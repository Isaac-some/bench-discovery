import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, rename, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
//#region packages/contracts/src/time.ts
const OFFSET_MS = 288e5;
/** YYYY-MM-DD of the instant in Beijing time. */
function beijingDate(instant) {
	return new Date(new Date(instant).getTime() + OFFSET_MS).toISOString().slice(0, 10);
}
//#endregion
//#region modules/benchmark-local/refresh-daily-discovery.mjs
const exec = promisify(execFile);
const dayMs = 864e5;
const cutoff = (time, days) => (/* @__PURE__ */ new Date(new Date(time).getTime() - days * dayMs)).toISOString();
const text = (value, max) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
const inWindow = (stamp, since, now) => Number.isFinite(Date.parse(stamp)) && Date.parse(stamp) >= Date.parse(since) && Date.parse(stamp) <= Date.parse(now);
function project(url) {
	const value = URL.parse(url);
	if (value?.hostname.toLowerCase() !== "github.com") return "";
	const [owner, repo] = value.pathname.toLowerCase().split("/").filter(Boolean);
	return owner && repo ? "github:" + owner + "/" + repo.replace(/\.git$/, "") : "";
}
function catalogIdentities(rows) {
	const known = /* @__PURE__ */ new Map();
	for (const { item } of rows) {
		for (const id of [
			item.id,
			...item.aliases || [],
			item.providerId
		]) if (id) known.set(id.toLowerCase(), item.id);
		for (const url of [item.url, item.repositoryUrl]) {
			const key = project(url);
			if (key && !known.has(key)) known.set(key, item.id);
		}
	}
	return known;
}
async function getJSON(url) {
	async function read() {
		const { stdout } = await exec("curl", [
			"--fail",
			"--silent",
			"--show-error",
			"--location",
			"--proto",
			"=https",
			"--proto-redir",
			"=https",
			"--max-time",
			"20",
			"--user-agent",
			"BENCH daily public discovery",
			url.href
		], { maxBuffer: 5e6 });
		return JSON.parse(stdout);
	}
	try {
		return await read();
	} catch {
		return read();
	}
}
const feeds = [{
	id: "github",
	name: "GitHub",
	label: "新锐 Agent 项目",
	async collect(now, read) {
		const since = cutoff(now, 7);
		const query = "topic:ai-agent stars:>=2 fork:false archived:false created:>=" + since.slice(0, 10);
		const url = new URL("https://api.github.com/search/repositories");
		url.search = new URLSearchParams({
			q: query,
			sort: "stars",
			order: "desc",
			per_page: "50"
		});
		const page = await read(url);
		if (!Array.isArray(page.items) || page.incomplete_results) throw Error("GitHub 查询不完整");
		const items = page.items.filter((r) => !r.fork && !r.archived && !r.private && r.language && r.size > 0 && project(r.html_url) && r.stargazers_count >= 2 && inWindow(r.created_at, since, now)).map((r) => ({
			id: project(r.html_url),
			title: text(r.name, 110),
			publisher: text(r.owner?.login, 80),
			url: r.html_url,
			description: text(r.description, 230),
			eventAt: r.created_at,
			eventDay: beijingDate(r.created_at),
			stars: r.stargazers_count
		})).sort((a, b) => b.stars - a.stars || b.eventAt.localeCompare(a.eventAt) || a.id.localeCompare(b.id));
		return {
			queryUrl: url.href,
			scanned: page.items.length,
			items
		};
	}
}, {
	id: "mcp",
	name: "MCP Registry",
	label: "MCP 版本动态",
	async collect(now, read) {
		const since = cutoff(now, 1);
		const url = new URL("https://registry.modelcontextprotocol.io/v0.1/servers");
		url.search = new URLSearchParams({
			limit: "100",
			version: "latest",
			updated_since: since
		});
		const queryUrl = url.href;
		const rows = [], cursors = /* @__PURE__ */ new Set();
		let next;
		for (let page = 0; page < 10; page++) {
			if (next) url.searchParams.set("cursor", next);
			const response = await read(url);
			if (!Array.isArray(response.servers)) throw Error("MCP Registry 数据格式异常");
			rows.push(...response.servers);
			next = response.metadata?.nextCursor;
			if (!next) break;
			if (cursors.has(next)) throw Error("MCP Registry 返回了重复的游标");
			cursors.add(next);
		}
		const items = rows.flatMap((record) => {
			const r = record.server, meta = record._meta?.["io.modelcontextprotocol.registry/official"];
			if (!r?.name || !r.version || !meta?.isLatest || meta.status !== "active" || !inWindow(meta.publishedAt, since, now)) return [];
			return [{
				id: "mcp-registry:" + r.name.toLowerCase(),
				project: project(r.repository?.url),
				title: text(r.title || r.name.split("/").at(-1), 110),
				publisher: text(r.name, 180),
				version: text(r.version, 55),
				url: "https://registry.modelcontextprotocol.io/v0.1/servers/" + encodeURIComponent(r.name) + "/versions/" + encodeURIComponent(r.version),
				description: text(r.description, 230),
				eventAt: meta.publishedAt,
				eventDay: beijingDate(meta.publishedAt)
			}];
		}).sort((a, b) => Date.parse(b.eventAt) - Date.parse(a.eventAt) || a.id.localeCompare(b.id));
		return {
			queryUrl,
			scanned: rows.length,
			capped: !!next,
			items
		};
	}
}];
function nextSnapshot(previous, observations, now, known = /* @__PURE__ */ new Map()) {
	const date = beijingDate(now);
	const days = previous?.days || [];
	if (days[0]?.date > date) throw Error("已有更新日期的快照，拒绝覆盖");
	const same = days.find((d) => d.date === date);
	const older = days.filter((d) => d.date < date);
	const seen = /* @__PURE__ */ new Set();
	if (!observations.some((result) => result?.items?.length)) throw Error("所有信源均未取得有效记录，原快照保留");
	return {
		schemaVersion: 1,
		days: [{
			date,
			sources: feeds.map(({ id, name, label }, i) => {
				const fixed = same?.sources.find((s) => s.id === id && s.status === "ok");
				const before = older.flatMap((d) => d.sources).find((s) => s.id === id && s.status === "ok") || older[0]?.sources.find((s) => s.id === id && s.items.length);
				let source = fixed;
				if (!fixed) {
					const data = observations[i];
					if (!data?.items?.length) source = before ? {
						...before,
						status: "retained"
					} : {
						id,
						name,
						label,
						status: "unavailable",
						observedOn: null,
						items: []
					};
					else {
						const items = [];
						for (const entry of data.items) {
							const catalogId = known.get(entry.id) || known.get(entry.project);
							const identity = catalogId || entry.project || entry.id;
							if (seen.has(identity) || items.some((item) => item.identity === identity)) continue;
							const old = before?.items.find((item) => item.identity === identity || item.id === entry.id);
							const change = !before ? "baseline" : old ? "continuing" : "new";
							items.push({
								...entry,
								identity,
								catalogId,
								change,
								...old && Number.isFinite(entry.stars) ? { starChange: entry.stars - old.stars } : {}
							});
							if (items.length === 6) break;
						}
						source = {
							id,
							name,
							label,
							status: "ok",
							observedOn: date,
							observedAt: now,
							comparedOn: before?.observedOn || null,
							queryUrl: data.queryUrl,
							scanned: data.scanned,
							capped: !!data.capped,
							items
						};
					}
				}
				const items = source.items.filter((item) => !seen.has(item.identity));
				for (const item of items) seen.add(item.identity);
				return {
					...source,
					items
				};
			})
		}, ...older].slice(0, 7)
	};
}
async function saveSnapshot(output, snapshot) {
	const temp = output + "." + process.pid + ".tmp";
	await writeFile(temp, JSON.stringify(snapshot, null, 2) + "\n");
	await rename(temp, output);
}
async function run(output, catalog) {
	if (!output || !catalog) throw Error("Pass the daily snapshot path and public resources.json.gz");
	const previous = await readFile(output, "utf8").then(JSON.parse).catch((error) => {
		if (error.code !== "ENOENT") throw error;
		return null;
	});
	const now = (/* @__PURE__ */ new Date()).toISOString();
	let addedDates = false;
	for (const day of previous?.days || []) for (const source of day.sources) for (const item of source.items) if (!item.eventDay) {
		item.eventDay = beijingDate(item.eventAt);
		addedDates = true;
	}
	const current = previous?.days?.find((d) => d.date === beijingDate(now));
	if (current?.sources.length === feeds.length && current.sources.every((s) => s.status === "ok")) {
		if (addedDates) await saveSnapshot(output, previous);
		console.log("已采集当天的完整快照", current.date);
		return;
	}
	const known = catalogIdentities(JSON.parse(gunzipSync(await readFile(catalog))));
	const snapshot = nextSnapshot(previous, await Promise.all(feeds.map(async (feed) => {
		try {
			return await feed.collect(now, getJSON);
		} catch (error) {
			console.error(feed.name, "采集失败", error.message);
			return null;
		}
	})), now, known);
	await saveSnapshot(output, snapshot);
	console.log(snapshot.days[0].date, snapshot.days[0].sources.map((s) => s.name + " " + s.status + " " + s.items.length).join(" / "));
}
if (import.meta.main) await run(process.argv[2], process.argv[3]);
//#endregion
export { catalogIdentities, feeds, nextSnapshot, beijingDate as shanghaiDay };

# 现场演示｜哪些 PDF 可以交给工具批量处理？

**在线演示**　在线原型未接入 AI，暂不支持配置 AI，并非落地产品。点击测试按钮会提示「在线原型不支持此项演示」。请直接查看已留存的实测结果。

**先把能复制文字的 PDF 和扫描件分开。** 同一张标注工单，文字版 8 项全对，扫描版没有输出。现场用两份文件展示为什么要先试再决定。

[打开问询示例](https://isaac-some.github.io/bench-discovery/#/inquiry/work-order)　[需求 TXT](https://isaac-some.github.io/bench-discovery/samples/work-order.txt)　[两版工单与逐项结果](https://isaac-some.github.io/bench-discovery/#/tasks/tool-check?run=pdf-table-2514)

## 1　给它一份真实需求

打开在线问询示例，核对下方预置的业务要求。TXT 是需求原话，实际送给工具的是两份合成 PDF。

> 把带文字层的 PDF 文档转成 Markdown，供标注人员整理训练语料。请保留标注工单的表格结构。验收时核对表头、分隔行、三行素材编号、帧数和金额，以及总帧数和总金额。全部一致才通过，空白输出算失败。请用同一工单的扫描版做对照，单独说明适用范围。

点「先核对需求」，看「文档文本提取」「内容重组」和四条验收条件。扫描版只做对照。点「查询证据」查看报告。

## 2　选方案，核对留存结果

| 操作 | 现场要看什么 |
|---|---|
| 打开[问询报告](https://isaac-some.github.io/bench-discovery/#/inquiry/work-order-report)，对第二项展开「查看依据与适用条件」 | PyMuPDF4LLM 排在 mineru 之后。选它是因为有对应的工单样本，两款尚未做同题对测。 |
| 点「加入候选区」查看[已选方案](https://isaac-some.github.io/bench-discovery/#/tasks/new?selection=work-order)和[单测配置](https://isaac-some.github.io/bench-discovery/#/tasks/tool-check?plan=pdf-table-v1&selection=work-order) | PyMuPDF4LLM 2.2 关闭 OCR，同一张表用文字版与扫描版各验 8 项。点「运行工具单测」只显示原型提示，再点「查看已有实测结果」。 |
| 打开[逐项结果](https://isaac-some.github.io/bench-discovery/#/tasks/tool-check?run=pdf-table-2514)，下载两份合成样本 | 文字版 RIVER 是 350 帧、92.50。全表合计 710 帧、208.50。扫描版实际输出为空，判未通过。12 月 15 日 12:33 本机实测合计用时 1.63 秒。 |
| 查看[经验候选](https://isaac-some.github.io/bench-discovery/#/cte?id=pdf-table) | 截至 12:33 有四次一致记录，同一工单仍只算一道独立题。正式工作区由人决定是否参与重排、标成证据不足或撤回。 |

**本机另测过的条件**　单测文字版并加验工单编号时通过 9/9，编号为 2514。自定义结果不进入这条经验。在线演示使用两版、8 项的固定对照。

## 3　讲清楚排序如何改善

- **先有资料，再谈选择。** 打开[工具来源](https://isaac-some.github.io/bench-discovery/#/discover?id=pymupdf4llm)和[三层 Wiki 示例](https://isaac-some.github.io/bench-discovery/#/wiki?id=pymupdf4llm)。摘要帮助发现，任务、输入输出和限制用于匹配，原文与实测用来核对。
- **解释数字。** 早期短需求有 38 个候选。12 月 15 日的完整需求从 5,893 个工具类资源中召回并重排 45 个。历史卡显示的 20 个是各步骤、方案与可选框架合并去重后的候选。报告展示 10 项方案与备选，其中两项是独立工具。两个版本的报告各自保留，数量变化不能用来证明质量提升。
- **复核经历的影响。** 在隔离验证中，人工启用这条经验后工具从第二升至第一，撤回后又回到第二。扫描件不沿用文字版经验。公开页面只读，不改变正式排序。

## 4　数据和结论

**测试目标**是确认标注员拿到的 Markdown 是否保留了各行素材编号、帧数与金额的对应关系。

- **变量**只有 PDF 是否包含文字层。固定同一工单、PyMuPDF4LLM 2.2、关闭 OCR 和版面模型，使用相同的验收标准。
- **量化标准**为每份通过项数除以 8。8 项全对才通过，空白输出判失败。表内是同一道独立工单的两种输入，两份合计耗时 1.63 秒。

| 检查项 | 预期 | 文字版 | 扫描版 |
|---|---|---|---|
| 表头 | Clip · Frames · Amount | 一致 | 未找到 |
| Markdown 分隔行 | 3 列 | 符合 | 不符合 |
| 含表头和分隔行 | 5 行 | 5 行 | 0 行 |
| MANGO | 120 帧 · 48.75 | 一致 | 未找到 |
| RIVER | 350 帧 · 92.50 | 一致 | 未找到 |
| NORTH | 240 帧 · 67.25 | 一致 | 未找到 |
| 总金额 | 208.50 | 208.50 | 未找到 |
| 总帧数 | 710 | 710 | 未找到 |
| 通过项 | 8/8 | 8/8 | 0/8 |

同版文字工单可以继续试用，扫描件须另测识别流程。仅一张工单，不能据此估算批量通过率。

export function formalRunRows(data) {
  const sets = new Map(data.datasets.map(d => [d.id, d]));
  return data.runs.flatMap(run => {
    const set = sets.get(run.datasetId);
    if (!set) return [];
    const motion = set.category === '运动标注';
    const condition = [run.model, run.arm + ' 组', '限时 ' + run.deadlineSeconds + ' 秒'].join(' · ');
    const row = {
      datasetId: set.id, datasetVersion: data.materialsSha256, datasetName: set.name,
      groupCondition: condition, scene: set.name + ' · ' + condition,
      modelName: run.harness, modelVersion: condition, uri: 'harness:' + JSON.stringify([run.harness, run.model, run.arm, run.deadlineSeconds]),
      taskId: run.id, ruleVersion: '1', composition: run.harness + ' + ' + condition,
      sampleIds: [set.caseId], total: 1,
    };
    // A case gets a single verified pass/fail. No delivery or an unverified model leaves the outcome unknown.
    const verified = run.confirmedModel === true;
    const passed = motion ? run.status === 'qualified' : run.status === 'objective_pass';
    const evaluated = verified && (motion ? Number.isFinite(run.score) : passed);
    return [{ ...row,
      capabilityId: motion ? 'action-recognition' : 'guided-media-conversion',
      label: motion ? '完整运动标注达标（5 Hz 覆盖且总分达到 80）' : '分镜整包客观验收',
      ruleId: motion ? 'motion5hz' : '成片、镜头清单与逐镜手稿通过客观检查',
      evaluated: Number(evaluated), passed: Number(evaluated && passed),
    }];
  });
}

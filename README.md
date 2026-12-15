# BENCH 数据生产选型与评测 · 在线原型

[打开原型](https://isaac-some.github.io/bench-discovery/#/dashboard) · [演示用例和测评表](docs/BENCH-现场演示.md) · [产品说明](docs/BENCH-产品说明.md) · [发布记录](https://github.com/Isaac-some/bench-discovery/actions/workflows/pages.yml)

**未接入 AI，暂不支持配置 AI，并非落地产品。** 点击测试按钮会显示「在线原型不支持此项演示」。工单和对照任务展示已留存的实测记录，不会在线调用模型、启动任务或改变正式排序。

## 一张标注工单能直接交给工具处理吗？

[打开预置需求](https://isaac-some.github.io/bench-discovery/#/inquiry/work-order)，点「先核对需求」与「查询证据」。同一份 PDF 用文字版和扫描版各测一次。关闭 OCR 后，文字版通过 8 项，扫描版输出为空。两份材料来自同一张合成工单，仍需单独验证其他版式。

| 环节 | 打开查看 |
|---|---|
| 发现与收录 | [工具与来源](https://isaac-some.github.io/bench-discovery/#/discover?id=pymupdf4llm) |
| 理解能力 | [三层 Wiki](https://isaac-some.github.io/bench-discovery/#/wiki?id=pymupdf4llm) |
| 解析需求 | [两个步骤和四条验收条件](https://isaac-some.github.io/bench-discovery/#/inquiry/work-order) · [需求 TXT](https://isaac-some.github.io/bench-discovery/samples/work-order.txt) |
| 召回与重排 | [问询报告](https://isaac-some.github.io/bench-discovery/#/inquiry/work-order-report) · [已选方案](https://isaac-some.github.io/bench-discovery/#/tasks/new?selection=work-order) |
| 评测 | [配置预览](https://isaac-some.github.io/bench-discovery/#/tasks/tool-check?plan=pdf-table-v1&selection=work-order) · [样本和逐项实测](https://isaac-some.github.io/bench-discovery/#/tasks/tool-check?run=pdf-table-2514) |
| 经验回流 | [适用条件和人工审核状态](https://isaac-some.github.io/bench-discovery/#/cte?id=pdf-table) |

## 其他可用内容

- [发现](https://isaac-some.github.io/bench-discovery/#/discover)、[每日热点](https://isaac-some.github.io/bench-discovery/#/discover?view=daily)和[公开知识库](https://isaac-some.github.io/bench-discovery/#/wiki)保留检索与来源核对。
- [评测集](https://isaac-some.github.io/bench-discovery/#/datasets)支持浏览和导入题目。[评测任务](https://isaac-some.github.io/bench-discovery/#/tasks)可查看逐题证据、保存草稿和核对外部答卷。个人草稿和导入的资料保存在当前浏览器。请勿导入敏感资料或填写凭证。
- [目录盲检](https://isaac-some.github.io/bench-discovery/#/discover?view=trials)、[播客质检](https://isaac-some.github.io/bench-discovery/#/tasks/batch?run=podcast-review)、[60 题评测集](https://isaac-some.github.io/bench-discovery/#/datasets/wiki-comparison)和[三层 Wiki 对照](https://isaac-some.github.io/bench-discovery/#/tasks/wiki-comparison)均为阶段记录，时间与范围以各页标注为准。

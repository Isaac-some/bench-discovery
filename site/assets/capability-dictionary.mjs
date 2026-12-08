export const dictionaryVersion = '1.1.0';

export const capabilityAxes = [
 ['perception','感知识别'], ['reasoning','关系与推理'], ['creation','生成与编辑'],
 ['instruction','指令遵循'], ['long-input','长输入处理'],
].map(([id,name]) => ({id,name}));

// Each row holds a reusable decision, independent of the source or project.
const groups = [
 ['perception','recognition','文字与语音识别',[
  ['visual-text-transcription','画面文字转录','将图片、扫描件或视频画面中可见的文字转成文本。','证据显示可将可见文字转录为文本。质量证据应包含对照文本和错字、遗漏或多写的统计。'],
  ['document-text-extraction','文档文本提取','从带可读文本层的文件提取原有文字。','证据显示可从对应文件格式取出已有文字。仅支持扫描识别时归画面文字转录。'],
  ['speech-transcription','人声转写','将音频或视频中可听见的人声转成文本。','证据显示可输出语音转写文本。质量证据应说明语种与音频条件。'],
 ]],
 ['perception','objects','对象与场景识别',[
  ['object-recognition','对象识别','判断输入中是否存在指定对象或识别对象类别。','输出能指出对象是否存在或其类别，实测与标注对象对照。'],
  ['scene-recognition','场景识别','判断输入所属的场景类别。','输出能给出场景类别，实测与场景标签对照。'],
 ]],
 ['perception','attributes','属性与状态识别',[
  ['attribute-recognition','属性识别','识别指定对象的颜色、形态、景别等可观察特征。','输出能给出指定特征，实测与该属性的参考标签对照。'],
  ['state-recognition','状态识别','识别指定对象在某时刻或片段所处的状态。','输出能判断指定状态，实测与对应对象和范围的标签对照。'],
 ]],
 ['perception','actions','动作与变化识别',[
  ['camera-motion-recognition','运镜识别','以背景为参照判断相机运动，包括摄影机静止而主体移动的情况。','输出应与相机运动标注对照，并注明主体运动和可观察条件。'],
  ['action-recognition','动作识别','判断人物或物体做了什么动作，或主体如何运动。','输出能识别指定动作，测试证据保留动作类型和输入模态。'],
  ['change-recognition','变化识别','判断指定对象是否发生变化，或识别变化类型。','输出能指出指定变化，实测以变化前后的样本或标注为准。'],
 ]],
 ['perception','localization','位置与区间定位',[
  ['spatial-localization','空间位置定位','要求返回对象区域、位置或坐标。','输出可定位到约定的区域或坐标。质量证据应注明坐标系及误差口径。'],
  ['temporal-localization','时间区间定位','要求返回指定事件的时间点或起止区间。','输出可返回指定时间点或区间。质量证据应注明时间单位和容差。'],
 ]],
 ['reasoning','spatial','空间关系',[
  ['relative-direction','相对方向判断','按指定参照系判断左右、上下、前后等方向。','输出能按同一参照系判断方向，实测保留该参照系。'],
  ['spatial-configuration','距离与空间关系判断','判断远近、遮挡、包含或相交等空间关系。','输出能判断所问空间关系，实测与同一视角下的关系标注对照。'],
 ]],
 ['reasoning','temporal','时序关系',[
  ['event-ordering','事件先后排序','要求判断事件发生的先后次序。','输出能给出指定事件的次序，实测保留模态和排序口径。'],
  ['event-overlap','事件同时性判断','要求判断指定事件是否同时发生或时间上重叠。','输出能判断指定事件的同时性，实测说明时间范围与重叠定义。'],
 ]],
 ['reasoning','logic','逻辑与因果推理',[
  ['constraint-deduction','条件推导','根据给定事实和条件推出结果。','输出能得出满足题中条件的结论，实测使用可核对的结论或判例。'],
  ['causal-inference','因果判断','要求在已有证据下判断事件原因或影响。','输出能辨识证据所支持的因果关系，实测使用已确认的因果规则或答案。'],
 ]],
 ['reasoning','evidence','证据核验',[
  ['claim-verification','说法核验','核对一条主张是否被提供的材料支持。','输出能指出支持、冲突或证据不足，实测包含可回查的依据。'],
  ['conflict-detection','冲突识别','找出材料中相互矛盾的事实或说法。','输出能定位矛盾说法，实测按参考冲突及来源核对。'],
 ]],
 ['creation','generation','内容生成',[
  ['text-generation','文本与代码生成','按目标生成新的可读文字或代码。','输出能形成指定类型的文字或代码。评测须说明实际任务和可判定的内容要求。'],
  ['media-generation','媒体生成','按目标生成图像、音频、视频或三维成品。','输出能形成所需模态成品。评测须说明输出模态及成品要求。'],
 ]],
 ['creation','editing','内容编辑',[
  ['targeted-edit','指定内容修改','对给定内容的指定部分实施改动。','输出能完成指定改动，实测只按该改动的目标判定。'],
  ['unchanged-content-preservation','非目标内容保留','保留未要求修改的指定内容或结构。','输出中的保护对象应与输入在约定口径下保持一致。'],
 ]],
 ['creation','reorganization','摘要与重组',[
  ['summary-generation','要点提炼','从已有内容中提炼关键信息或结论。','输出应覆盖参考要点，实测可逐条核对保留与否。'],
  ['content-reorganization','内容重组','按给定分类或结构重新组织已有内容。','输出能把指定内容放入目标位置，实测与参考结构对照。'],
 ]],
 ['creation','modality','跨模态转换',[
  ['media-description','媒体内容描述','将视觉、声音或其他媒体的含义转换为文字描述。','描述应覆盖参考材料明确可见或可听的目标事实。'],
  ['guided-media-conversion','基于参考的媒体转换','将参考材料转换为另一种媒体形式，并保留指定对应关系。','成品应与参考材料在所要求的结构或细节上对应，实测说明保留项。'],
 ]],
 ['instruction','scope','任务范围遵循',[
  ['subject-scope','对象范围遵循','只处理指定对象或明确排除某类对象。','输出涵盖指定对象且可单独核对被排除对象是否出现。'],
  ['segment-scope','区段范围遵循','只处理指定页面、区段或时间范围。','输出依据位于要求的区段，实测可逐项核对边界。'],
 ]],
 ['instruction','rules','业务规则遵循',[
  ['rule-based-classification','按业务规则归类','根据业务类别定义或优先顺序对输入归类。','输出类别应符合给定规则，实测保留规则和样本预期类别。'],
  ['field-extraction','指定字段抽取','按字段定义从来源材料提取指定值。','输出所需字段应与参考值一致，按字段独立核对。'],
 ]],
 ['instruction','format','输出格式遵循',[
  ['structured-output','结构化输出','输出必须符合字段、类型、JSON 或表格结构。','产物能按约定格式解析，每个必填字段和类型可独立核对。'],
  ['constrained-answer','限定形式回答','输出限制为指定选项、字数、单位或固定写法。','逐项核对约定的选项、长度、单位或写法。'],
 ]],
 ['instruction','uncertainty','缺失与不确定处理',[
  ['missing-value-handling','缺失值处理','原材料没有指定信息时，要求按约定留空或填标记。','缺项在输出中使用约定的空值或缺失标记。'],
  ['uncertainty-response','不确定时拒判','在观察条件不足或证据冲突时要求返回无法判断。','证据不足样本上应输出约定的拒判值。'],
 ]],
 ['long-input','long-retrieval','长输入信息定位',[
  ['long-context-retrieval','长材料关键信息检索','从明显较长的材料中寻找指定信息。','证据须保留真实输入长度，输出与目标信息对照。仅有最大输入规格时记录为规格。'],
  ['source-localization','原文出处定位','为结论提供页码、章节、时间或其他可核查出处。','输出能定位到对应材料及位置，实测以可回查位置为准。'],
 ]],
 ['long-input','cross-segment','跨段关联',[
  ['cross-section-synthesis','跨章节信息关联','要求把分布于多个章节或段落的材料连起来得出结论。','证据显示结论需要综合分隔的段落，实测保留长度、范围和依据。'],
  ['long-video-association','长视频跨片段关联','要求把相隔较远的视频片段中的对象或事件联系起来。','证据显示能跨目标时间跨度建立对应关系，实测保留视频长度和涉及区段。'],
 ]],
 ['long-input','coverage','全局覆盖',[
  ['full-input-extraction','全量信息提取','要求找齐整份材料中目标类别的内容。','输出可逐项核对是否覆盖参考清单，证据保留材料范围。'],
  ['whole-content-summary','全篇内容概括','要求概括整个长材料的总体内容。','输出可按参考章节或片段独立核对覆盖，证据保留材料长度和范围。'],
 ]],
 ['long-input','integration','跨材料整合',[
  ['cross-document-join','跨材料实体对齐','要求将多份材料中同一对象的记录对齐并合并。','输出能按可靠标识合并相同对象，实测说明材料数量与主键或实体规则。'],
  ['multi-source-synthesis','多源综合结论','要求结合多份材料形成可追溯的综合结论。','输出能综合指定来源的关键依据，按来源及目标结论独立核对。'],
 ]],
];

export const cameraMotionTerms = ['运镜', '镜头运动', '相机运动', '摄影机运动', 'camera motion'];
const aliases = {
  'camera-motion-recognition': cameraMotionTerms,
  'action-recognition': ['主体动作', '主体运动', '主体移动'],
  'change-recognition': ['对象状态变化', '状态变化'],
  'visual-text-transcription': ['OCR', '图片文字转录'],
  'speech-transcription': ['ASR', '语音转写'],
};

export const capabilityDictionary = groups.flatMap(([axisId,groupId,groupName,items]) =>
 items.map(([id,name,requirementRubric,resourceRubric]) =>
  ({id,name,axisId,groupId,groupName,requirementRubric,resourceRubric,aliases:aliases[id] || []})));

export const capabilityById = new Map(capabilityDictionary.map(item => [item.id,item]));
export const matchTags = {
 formats: ['scan-pdf','text-pdf','image','audio','video','text','markdown','docx','csv','json','html','code','model-3d'],
 conditions: ['page-index','reading-order','timestamps','coordinates','local-only','open-source','api-access','batch','chinese','english','whole-book'],
};

// The same subject must own a camera-motion question at discovery and at writeback.

export const categoryCapabilities = new Map(Object.entries({
  方向: 'relative-direction',
  '左右、方向测试': 'relative-direction',
  动作识别测试: 'action-recognition',
  主体运动: 'action-recognition',
  动作先后测试: 'event-ordering',
  景别测试: 'attribute-recognition',
  对象状态变化: 'change-recognition',
  数学推理: 'constraint-deduction',
  数学应用题: 'constraint-deduction',
  ...Object.fromEntries(cameraMotionTerms.flatMap(term =>
    [[term, 'camera-motion-recognition'], [term + '测试', 'camera-motion-recognition']])),
}));

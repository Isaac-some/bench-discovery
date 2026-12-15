// Authored capability standards. Case links are restricted to the published archive.
export const entries = [
{
  "id": "visual-text-transcription",
  "name": "画面文字转录",
  "business": "扫描与截图",
  "definition": "把图片、扫描页或视频帧中可见的文字转成可编辑文本。逐字转录、短字段完全匹配和阅读顺序分别反映不同错误。比如识别对所有字、却把左右两栏拼错时，文字转录可以得分，阅读顺序另行核对。",
  "contract": "输入原始图片或指定视频帧，并说明需要转录的区域。参考答案由两位标注员独立对照像素抄录，分歧回看原图后裁决，确实看不清的部分单列。开始前冻结繁简、标点、换行和空白的归一化约定。交付按区域或阅读顺序给出可编辑原文，标明无法辨认的位置。按清晰、旋转、低清和遮挡分别汇总。",
  "cases": [],
  "aliases": [
    "OCR",
    "图片文字转录",
    "扫描件识别",
    "图片文字",
    "识别图中文字",
    "扫描件转文字"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "图片理解",
    "materials": [
      "图片",
      "扫描页",
      "视频关键帧"
    ],
    "order": 0
  },
  "dimensions": [
    {
      "id": "visible-text",
      "name": "可见字准确性",
      "method": "先按相同规则归一化参考和交付，再对每个约定区域做最小编辑距离对齐。字符错误率 CER =（替换 + 删除 + 插入）÷ 参考字符数。整页漏交时，全部可读参考字计删除。空白参考区域中多写的字另报，避免用零作分母。跨页汇总先加总错误数和参考字符数再相除。金额和日期等短字段另报完全匹配率，并列出正确数和参考字段数。",
      "example": "参考「实收十八元」共 5 字。照录得 CER 0%，金额完全匹配。输出「实收十元」少 1 字，CER 为 1/5 = 20%，金额字段计 0/1。若另多写 1 字，则同一区域内共 2 个编辑错误。",
      "edge": "把「壹」自动改成「一」可能对转账有用。转录若要求原样，仍应分别留存原文和归一化字段。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2412.07626v1",
          "title": "OmniDocBench",
          "venue": "2024 · arXiv 2412.07626",
          "reference": "表 3、表 4、表 5",
          "claim": "表 3 按九类 PDF 页面比较文本编辑距离，表 4 单列模糊、水印等条件，表 5 再按栏数比较阅读顺序。字符正确和阅读顺序需要分别检查。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同页清晰扫描和模糊复拍，另加空白框与双栏页",
    "formula": "CER = (替换 + 删除 + 插入) / 参考字符数",
    "recipe": "cer",
    "code": "def edits(ref, out):\n    row = list(range(len(out) + 1))\n    for i, a in enumerate(ref, 1):\n        cur = [i]\n        for j, b in enumerate(out, 1):\n            cur.append(min(cur[-1]+1, row[j]+1, row[j-1]+(a != b)))\n        row = cur\n    return row[-1]\nref, out = \"实收十八元\", \"实收十元\"\nprint(edits(ref, out) / len(ref) if ref else None)",
    "prompt": "按阅读顺序转录每个编号区域，保留原字形和换行。无法辨认处写「看不清」，不要补全。"
  }
},
{
  "id": "document-text-extraction",
  "name": "文档文本提取",
  "business": "可选中文本的 PDF",
  "definition": "从文档现有文本层恢复文字和阅读顺序。输入可带排版、标题与多栏。",
  "contract": "取含可读文本层的原始文档，人工确认选定页面、文字范围和阅读顺序。输出按页的文本及对应段落。",
  "cases": [],
  "aliases": [
    "文档解析",
    "提取文档文字",
    "PDF解析"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "语言",
    "branch": "阅读与提取",
    "materials": [
      "文本",
      "文档",
      "表格"
    ],
    "order": 20
  },
  "dimensions": [
    {
      "id": "layer-text-order",
      "name": "文本覆盖与阅读顺序",
      "method": "按参考段落逐一核对文本匹配率，再在匹配的段落上计算阅读顺序错误。图像页单列，无文本层则返回无可抽取文字。",
      "example": "参考段落顺序是 A、B、C、D，交付 A、C、B、D。4/4 段落找到，6 对相对顺序中只有 B、C 一对颠倒，顺序错误率 1/6。",
      "edge": "把页眉按元素坐标插入双栏正文，字符可能都对，拼成的段落仍无法使用。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2412.07626v1",
          "title": "OmniDocBench",
          "venue": "2024 · arXiv 2412.07626",
          "reference": "表 3、表 4、表 5",
          "claim": "表 3 按九类 PDF 页面比较文本编辑距离，表 4 单列模糊、水印等条件，表 5 再按栏数比较阅读顺序。字符正确和阅读顺序需要分别检查。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "有文本层、双栏、嵌入图片、无文本层的 PDF",
    "formula": "顺序错误率 = 颠倒段落对 / 可比较段落对",
    "recipe": "order",
    "code": "from itertools import combinations\n# 只比较一一配对的段落，漏段与多段另列\nref, out = [\"A\", \"B\", \"C\"], [\"B\", \"A\", \"C\"]\nrank = {v:i for i,v in enumerate(out)}\ntests = [rank[a] > rank[b] for a,b in combinations(ref,2) if a in rank and b in rank]\nprint(sum(tests) / len(tests) if tests else None)",
    "prompt": "逐页读取文本层，按阅读顺序输出段落和页码。图像页标记无文本层。"
  }
},
{
  "id": "speech-transcription",
  "name": "人声转写",
  "business": "字幕与录音",
  "definition": "把有声材料中可辨听的人声转成文字。说话人归属、时间戳和话语理解各有口径。",
  "contract": "输入指定语种的原音频，按需标注停顿所需粒度；先冻结大小写、标点、分词或字符规范，再交转写正文。",
  "cases": [],
  "aliases": [
    "ASR",
    "语音转写",
    "语音转文字",
    "音频转录",
    "文本与原声",
    "文字标注和原声",
    "转写一致性"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "听觉",
    "branch": "语音理解",
    "materials": [
      "音频",
      "视频原声"
    ],
    "order": 32
  },
  "dimensions": [
    {
      "id": "speech-error",
      "name": "词或字错误率",
      "method": "用参考词数作分母，逐段对齐后统计漏词、错词和多词。中文例采用字符。噪声、重叠说话、静音分开，并另报静音误报。",
      "example": "参考「请 开 门」、结果「请 关 门」，1 个替换，WER 1/3。把正确句子归给错的人，转写错误率仍为 0，说话人归属项另记。",
      "edge": "共同说话时不能把原本可听见的第二个说话人的内容悄悄删掉。若两人确实不可辨，参考标记不确定并独立报告。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2212.04356#page=5",
          "title": "Robust Speech Recognition via Large-Scale Weak Supervision",
          "venue": "2022 · arXiv 2212.04356 · OpenAI",
          "reference": "§3.1，PDF 第 5 页",
          "claim": "零样本转写评估讨论了拼写与标点归一化对词错误率的影响。比较不同系统前须说明归一化方式。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同句清音、带噪、重叠发言和静音段",
    "formula": "WER = 词级最小编辑次数 / 参考词数",
    "recipe": "wer",
    "code": "def edits(ref, out):\n    row = list(range(len(out) + 1))\n    for i, a in enumerate(ref, 1):\n        cur = [i]\n        for j, b in enumerate(out, 1):\n            cur.append(min(cur[-1]+1, row[j]+1, row[j-1]+(a != b)))\n        row = cur\n    return row[-1]\nref, out = \"请 开 门\".split(), \"请 关 门\".split()\nprint(edits(ref, out) / len(ref) if ref else None)",
    "prompt": "原样记录可听见的发言，保留重复。分段输出文本，标出无法辨听区间。"
  }
},
{
  "id": "object-recognition",
  "name": "对象识别",
  "business": "图像盘点",
  "definition": "判断是否存在指定物体，并按题目要求确定类别。位置和数量只有题目明确要求时独立评价。",
  "contract": "输入原图、冻结类别表和显式疑似物体说明。输出每类是否出现。未知类别按题约定返回未知，完整保留无目标的负例。",
  "cases": [],
  "aliases": [
    "识别物体",
    "识别对象",
    "目标检测"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "图片理解",
    "materials": [
      "图片",
      "扫描页",
      "视频关键帧"
    ],
    "order": 1
  },
  "dimensions": [
    {
      "id": "category-evidence",
      "name": "逐类精确率与召回",
      "method": "逐类用是/否真值计数。精确率为正确报有除以所有报有，召回率为正确报有除以真有。无正例的类别单列。",
      "example": "9 张图中有 4 张包含手推车。报了 5 张、其中 3 张确实有，精确率 3/5，召回率 3/4。",
      "edge": "只有「车」大类的图没标「手推车」不一定是负例。需要人工明确核过的负例计算误报。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2604.22822#page=5",
          "title": "DO-Bench",
          "venue": "2026 · arXiv 2604.22822",
          "reference": "§3.1、§3.3",
          "claim": "同一场景里保留不常见的真实物体、移除按常识应出现的物体，用二值回答及精确率、召回率等统计区分误报与漏报。"
        },
        {
          "url": "https://arxiv.org/pdf/2409.09318#page=3",
          "title": "ODE",
          "venue": "2024 · arXiv 2409.09318",
          "reference": "§3.1、图 2",
          "claim": "用概念与属性的关系构造测试情境，分开检查对象存在性和属性错误。名称命中并不保证颜色绑定正确。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "目标在场、近似物替代、目标缺席、遮挡四种图像",
    "formula": "精确率 = TP / (TP + FP)，召回率 = TP / (TP + FN)",
    "recipe": "set",
    "code": "# 先按已冻结的规则将项目一一对齐到唯一编号\nref, out = {\"A\", \"B\"}, {\"B\", \"C\"}\ntp = len(ref & out)\nprint(\"precision\", tp / len(out) if out else None)\nprint(\"recall\", tp / len(ref) if ref else None)\nprint(\"missed\", ref - out, \"extra\", out - ref)",
    "prompt": "逐图判断候选类别是否出现。每类给出有、无或无法确定，并标明观察区域。"
  }
},
{
  "id": "scene-recognition",
  "name": "场景识别",
  "business": "场景标签",
  "definition": "识别画面表现的环境类别，例如教室、会议室、住宅走廊。辨认是否为某个具体地点是另一任务。",
  "contract": "给单张图，冻结场景类别树及多用途边界。输出一个最符合标签或题面允许的多标签集合。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "视觉",
    "branch": "图片理解",
    "materials": [
      "图片",
      "扫描页",
      "视频关键帧"
    ],
    "order": 2
  },
  "dimensions": [
    {
      "id": "scene-category",
      "name": "分场景准确率",
      "method": "以独立场景为分母报告准确率，同时逐类看混淆。训练和测试按场地切分，避免同一房间多角度出现在两边。",
      "example": "两类各 10 个房间，会议室对 9 个，教室对 6 个，宏平均准确率 75%。分析教室有多少被错分为会议室。",
      "edge": "圆桌是线索，单一物体不决定整个房间是什么。多用途空间事先规定可接受类别。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2406.10221v1",
          "title": "Short Film Dataset",
          "venue": "2024 · arXiv 2406.10221",
          "reference": "表 2",
          "claim": "短片题库将发生场景、人物与情节问题按类别出题。场景识别只取情境维度，不把剧情猜测计作可见事实。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "不同建筑的厨房、餐厅、开放式混合场景",
    "formula": "准确率 = 场景标签正确数 / 可判场景数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "只按给定场景词表判断环境，指出两条可见线索。混合空间按题面优先级处理。"
  }
},
{
  "id": "attribute-recognition",
  "name": "属性识别",
  "business": "商品与局部描述",
  "definition": "辨认指定实例或部件的可观察外观属性，例如颜色和表面材质。先确定目标，再填属性。",
  "contract": "输入图像、目标区域、属性词表和可见性规则。输出按对象关联的属性，可使用无法观察。",
  "cases": [],
  "aliases": [
    "景别",
    "物体颜色"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "图片理解",
    "materials": [
      "图片",
      "扫描页",
      "视频关键帧"
    ],
    "order": 3
  },
  "dimensions": [
    {
      "id": "attribute-match",
      "name": "可见属性逐项匹配",
      "method": "只以人工确认为可见的目标、属性对作正确率分母。不可见位置的猜测计入无据填写率。",
      "example": "指定蓝车的左轮是黑色、轮圈银色。交付黑色和灰色，2 项中 1 项正确。在车窗内看不见座椅时猜黑色，另记 1 次无据填写。",
      "edge": "拍摄色偏要么在标注任务中给色卡标准，要么接受事先约定的可见色范围。不可将反光直接当成材质证据。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2409.09318#page=3",
          "title": "ODE",
          "venue": "2024 · arXiv 2409.09318",
          "reference": "§3.1、图 2",
          "claim": "用概念与属性的关系构造测试情境，分开检查对象存在性和属性错误。名称命中并不保证颜色绑定正确。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "两个同类物体颜色互换和局部遮挡对照",
    "formula": "正确率 = 匹配的可见属性对 / 参考可见属性对",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "按目标编号填写颜色与材质。只报告可见属性，不可见写未知。"
  }
},
{
  "id": "state-recognition",
  "name": "状态识别",
  "business": "操作过程核对",
  "definition": "判断同一个对象在某一帧或片段处于哪个可观察状态，例如抽屉开或关。",
  "contract": "输入带目标定位和对应时点的图像或视频，可含相近状态和不可观察片段。输出该时点的状态。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "视觉",
    "branch": "图片理解",
    "materials": [
      "图片",
      "扫描页",
      "视频关键帧"
    ],
    "order": 4
  },
  "dimensions": [
    {
      "id": "state-at-time",
      "name": "对象与时点上的状态",
      "method": "只在给定目标、时点的可评分样本核对状态，按类别分层报告。被遮挡时，记录可见性，并用不可判断样本测无据归类。",
      "example": "第 3 秒抽屉开、第 8 秒关，交付两处均为开，按时点计 1/2。报告中可查到第 8 秒未识别。",
      "edge": "听见拉动声可能是打开也可能是关闭。题目若只给看不见抽屉的一帧，声音不足以作为视觉真值。",
      "sources": [
        {
          "url": "https://aclanthology.org/2024.findings-acl.517.pdf#page=3",
          "title": "TempCompass",
          "venue": "ACL Findings 2024",
          "reference": "§3.1.1、图 1",
          "claim": "把动作、速度、方向、属性变化和事件顺序分成五类问题。相近画面可以用不同帧序考查变化方向，不能用单个静态标签概括全部时序能力。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同一扇门在开启、关闭、遮挡时的定格图",
    "formula": "状态准确率 = 对象与时点均正确的状态数 / 可判样本数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "只判断指定时间点门的状态，标出目标与可见性。"
  }
},
{
  "id": "camera-motion-recognition",
  "name": "运镜识别",
  "business": "分镜标签",
  "definition": "以背景为参照判断相机的运动条件，例如机位固定、绕拍、摇摄与平移。输出定义先说明接受数字视窗运动还是实际机位运动。",
  "contract": "输入时间连续的视频和约定标签。需要判断真实机位时，参考可用位姿或已知拍法，主体运动配成困难对照。",
  "cases": [],
  "aliases": [
    "运镜",
    "镜头运动",
    "相机运动",
    "摄影机运动",
    "camera motion"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "视觉",
    "branch": "视频理解",
    "materials": [
      "视频",
      "连续帧"
    ],
    "order": 7
  },
  "dimensions": [
    {
      "id": "relative-camera-motion",
      "name": "相机方向与静动对照",
      "method": "按固定标签报告逐类准确率和成对全对率。有位姿时分开记录旋转误差和位置误差，仅给视频而无法分辨时保留未知。",
      "example": "一对视频分别是主体右移、机位固定和相机右移跟拍。两段均答相机右移，逐段 1/2，成对全对率为 0。",
      "edge": "广角变焦容易看起来像前移，固定机位下的数码裁切也会制造推镜效果。若无法确定实际机位，按可观察的构图变化报告。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2503.11651#page=3",
          "title": "VGGT",
          "venue": "2025 · arXiv 2503.11651",
          "reference": "§3.1、§3.3",
          "claim": "论文分列相机参数、点图、深度与查询点轨迹。相机的旋转、平移、焦距以及同一空间点的跨视图对应是不同输出。"
        },
        {
          "url": "https://arxiv.org/html/2410.23266v1",
          "title": "TOMATO",
          "venue": "2024 · arXiv 2410.23266",
          "reference": "§3.1 多帧增益、§3.2 帧序敏感性",
          "claim": "动作计数、方向、速度与频率是分开的任务。比较单帧与多帧、原序与乱序的表现，可检查是否靠静态画面猜中时序问题。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "固定机位人物横移、空场横摇、跟拍三组原片",
    "formula": "成对全对率 = 两个条件都答对的组数 / 有效对照组数",
    "recipe": "pair",
    "code": "# 每行是同组两个对照条件，分开判断后取联合通过\npairs = [(True,True), (True,False), (False,True)]\nprint(sum(a and b for a,b in pairs) / len(pairs) if pairs else None)",
    "prompt": "以静止背景为参考，区分摄影机和主体运动，逐段返回机位方向与依据。"
  }
},
{
  "id": "action-recognition",
  "name": "动作识别",
  "business": "运动标注",
  "definition": "识别指定主体的动作标签。动作属于哪个物体和在何时发生都要先约定。",
  "contract": "输入裁剪或完整视频、主体范围和动作词表。输出可观察动作，不从单帧臆测速度或方向。",
  "cases": [],
  "aliases": [
    "主体动作",
    "主体运动",
    "主体移动",
    "识别动作",
    "行为识别",
    "动作分类",
    "关键动作标签",
    "动作打标"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "视频理解",
    "materials": [
      "视频",
      "连续帧"
    ],
    "order": 8
  },
  "dimensions": [
    {
      "id": "action-label",
      "name": "主体动作标签",
      "method": "按冻结术语对指定主体的动作分类，报每类召回和混淆情况。视频切分、动作时间和对象选错作为其他分项，原片条件独立记录。",
      "example": "4 道动作片中有两道上摆、两道回摆，全部判上摆。总准确率 1/2，上摆召回 1，回摆召回 0。",
      "edge": "人物在跟拍下画面位置不变，动作仍可能是行走。将背景参照与人体姿态变化一起复核。",
      "sources": [
        {
          "url": "https://aclanthology.org/2024.findings-acl.517.pdf#page=3",
          "title": "TempCompass",
          "venue": "ACL Findings 2024",
          "reference": "§3.1.1、图 1",
          "claim": "把动作、速度、方向、属性变化和事件顺序分成五类问题。相近画面可以用不同帧序考查变化方向，不能用单个静态标签概括全部时序能力。"
        },
        {
          "url": "https://arxiv.org/pdf/2403.20254#page=3",
          "title": "Benchmarking the Robustness of Temporal Action Detection Models Against Temporal Corruptions",
          "venue": "2024 · arXiv 2403.20254",
          "reference": "§3.1、§3.2",
          "claim": "时序动作检测要求同时判断动作类别与时间位置。作者用视频时间扰动检验鲁棒性，适合检验分类与定位是否一同失效。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "一段原片分别指定运动者与旁观者，动作标签中加入相邻动作",
    "formula": "类召回 = 该类正确标签数 / 该类参考数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "仅按指定主体给动作标签，并指出支持该标签的时间窗。"
  }
},
{
  "id": "change-recognition",
  "name": "变化识别",
  "business": "前后对比",
  "definition": "判断指定对象在两个时间点之间是否发生约定变化，以及它从哪种状态变成哪种状态。",
  "contract": "提供同一对象的有序前后观测，以参考状态、变化类型和无变化反例为答案。更换对象或时点需要标明。",
  "cases": [],
  "aliases": [
    "对象状态变化",
    "状态变化",
    "对象变化"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "视频理解",
    "materials": [
      "视频",
      "连续帧"
    ],
    "order": 9
  },
  "dimensions": [
    {
      "id": "transition-direction",
      "name": "发生变化与变化方向",
      "method": "先测有变化与无变化，再对真有变化的样本核对对象、起始状态和结束状态是否都对。将无变化误报另计。",
      "example": "5 个有变化案例中，模型找对了 4 个，但仅 3 个起止方向都对，严格变化标签正确率 3/5。3 个无变化例错报 1 个，误报率 1/3。",
      "edge": "“打开”和“关上”可用相同物体与画面构成。只知道两个状态出现过，不能判断先后方向。",
      "sources": [
        {
          "url": "https://aclanthology.org/2024.findings-acl.517.pdf#page=3",
          "title": "TempCompass",
          "venue": "ACL Findings 2024",
          "reference": "§3.1.1、图 1",
          "claim": "把动作、速度、方向、属性变化和事件顺序分成五类问题。相近画面可以用不同帧序考查变化方向，不能用单个静态标签概括全部时序能力。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "对象改变、反向改变、不变但光照变化的成对图像",
    "formula": "变化方向正确率 = 两端与方向均正确数 / 真变化样本数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "比较同一目标的前后状态，列出起始状态、结果状态和变化方向。"
  }
},
{
  "id": "spatial-localization",
  "name": "指定主体的逐帧定位",
  "business": "运动标注",
  "definition": "在每个指定的原片时间点给同一目标画框。先由题面确定目标边界，例如人物框排除手持器材，吹风机框排除握持者的手和电线。",
  "contract": "输入包括原片、主体范围、抽样时点、坐标系及首帧参考（若题面提供）。输出每个指定时点唯一的边界框，约定归一化坐标或原片像素。原片没覆盖的时点、漏框和越界框分别记录。",
  "cases": [
    {
      "id": "public-harness-human01",
      "name": "原速人物运动标注",
      "caseId": "HUMAN01"
    },
    {
      "id": "public-harness-animal01",
      "name": "原速动物运动标注",
      "caseId": "ANIMAL01"
    },
    {
      "id": "public-harness-object01",
      "name": "原速物体运动标注",
      "caseId": "OBJECT01"
    }
  ],
  "aliases": [
    "边界框",
    "目标定位",
    "坐标定位",
    "定位人物",
    "人物定位",
    "行人定位"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "视觉",
    "branch": "图片理解",
    "materials": [
      "图片",
      "扫描页",
      "视频关键帧"
    ],
    "order": 5
  },
  "dimensions": [
    {
      "id": "frame-overlap",
      "name": "跟踪框重叠度与覆盖",
      "method": "计算预测框与参考框的交集面积除以并集面积，缺失和无效框按题面处理。运动三题按冻结的 60 个 5 Hz 时点核对，汇报有效框覆盖、平均重叠和丢失时点。三个中心锚点的偏差在这些题里另有分项。",
      "example": "复算样例。参考框面积 10,000 像素²，预测框包含整个目标也误圈入 2,500 像素² 的手持物。交集 10,000，并集 12,500，该时点 IoU 为 0.80。若这一帧漏交，覆盖少 1 个时点。原片题冻结的「逐帧跟踪」为 35 分。",
      "edge": "跟拍时，主体在画面里位置稳定，空间定位可以连续正确。真实行进方向需结合背景坐标和动作分项判断；60 个采样点也无法证明两个采样点之间持续跟对。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2408.00714v1",
          "title": "SAM 2",
          "venue": "2024 · arXiv 2408.00714",
          "reference": "图 3，Prompt encoder and mask decoder",
          "claim": "以点或框提示目标，结合历史帧信息预测掩膜，且允许遮挡时目标不出现。这里借鉴身份、可见性与位置分开记录的思路，框评分另由题面约定。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "单帧定位与定时采样序列分开，加入完全遮挡的时点",
    "formula": "IoU = 预测框与参考框的交集面积 / 并集面积",
    "recipe": "box",
    "code": "# 两框均为左、上、右、下，坐标须同尺度\na, b = (0,0,4,2), (1,0,5,2)\narea = lambda r: (r[2]-r[0]) * (r[3]-r[1])\ninter = max(0,min(a[2],b[2])-max(a[0],b[0])) * max(0,min(a[3],b[3])-max(a[1],b[1]))\nprint(inter / (area(a) + area(b) - inter))",
    "prompt": "以画面左上角为原点，给出指定目标的左、上、右、下边界。注明像素还是归一化值。"
  }
},
{
  "id": "temporal-localization",
  "name": "时间区间定位",
  "definition": "要求返回指定事件的时间点或起止区间。",
  "contract": "输出可返回指定时间点或区间。质量证据应注明时间单位和容差。",
  "cases": [],
  "aliases": [
    "时间戳",
    "时间定位",
    "时间段定位",
    "起止时间"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "视觉",
    "branch": "视频理解",
    "materials": [
      "视频",
      "连续帧"
    ],
    "order": 13
  },
  "dimensions": [
    {
      "id": "event-time",
      "name": "事件时间命中",
      "method": "先固定时间原点和采样精度。对同名事件一一配对，点事件核对绝对时间差，连续事件核对交集时长除以并集时长。漏掉和多报分别计数。",
      "example": "门铃在 12.4 秒响起，答案为 12.7 秒，晚 0.3 秒。第二次铃响没有返回，报告命中 1/2 和一次漏报。",
      "edge": "视频被裁掉片头后要换回原时间轴。只给“第二幕”无法验收到秒。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2403.20254#page=3",
          "title": "Benchmarking the Robustness of Temporal Action Detection Models Against Temporal Corruptions",
          "venue": "2024 · arXiv 2403.20254",
          "reference": "§3.1、§3.2",
          "claim": "时序动作检测要求同时判断动作类别与时间位置。作者用视频时间扰动检验鲁棒性，适合检验分类与定位是否一同失效。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "一段含重复铃声和一次无铃提示的原声视频",
    "formula": "时间偏差 = 预测时刻 − 参考时刻",
    "recipe": "delta",
    "code": "from decimal import Decimal\nactual, reference = Decimal(\"2.12\"), Decimal(\"2\")\nprint(actual - reference)  # 保留方向，按同一单位计算",
    "prompt": "按原时间轴列出每次指定事件发生的时刻或起止秒数，按开始时间排序。",
    "reviewBoundary": "看时间值从哪里来。沿原始记录找出事件发生的时刻或区间，可以逐段回放核实。按速度计算到达时间、对两个已知时刻做减法，只需核对推算过程。"
  }
},
{
  "id": "relative-direction",
  "name": "相对方向判断",
  "business": "空间关系问答",
  "definition": "给定观察者、参照物和目标，判定目标相对于参照物的方向。相机画面、物体自身朝向和世界坐标分别定义了“左”。",
  "contract": "冻结视图、两个对象的身份、参照系及可选方向。合成场景用相机位姿和几何投影生成参考；真实图片由标注者按相同定义复核。保存观察条件，近临界或主体朝向不可辨时单列。",
  "cases": [],
  "aliases": [
    "判断左右",
    "左右方向",
    "相对方位"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "推理",
    "branch": "空间与时序",
    "materials": [
      "图像",
      "视频",
      "文字",
      "时间轴"
    ],
    "order": 39
  },
  "dimensions": [
    {
      "id": "direction-by-frame",
      "name": "给定参照系的方向正确率",
      "method": "逐题核对对象、参照系和方向，正确题数除以有明确参考的题数。漏答计错。按观察者视角与物体视角分列；成对换视角题另列两题都答对的组数。",
      "example": "Atlas 拟测样例。面对相机的人举自己的右手，手在画面左侧。“在画面哪一边”答左，“人物举哪只手”答右。只答对前者时逐题得 1/2，整组得 0/1。",
      "edge": "镜像图可能翻转文字与物体朝向。换机位也可能产生遮挡。只给对称物体正面时，自身左侧的参考须能由题目确定。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2412.12693#page=2",
          "title": "SPHERE",
          "venue": "2024 · arXiv 2412.12693",
          "reference": "图 2",
          "claim": "单项任务区分距离、大小和位置，并分别考虑观察者视角与对象视角。组合任务再加入计数和逻辑推理。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "物体视角与观察者视角互换，左右翻转成对",
    "formula": "方向正确率 = 参照系与方向全对题数 / 可判题数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "按指定参照系说明 A 在 B 的哪一侧，写明参照方向。"
  }
},
{
  "id": "spatial-configuration",
  "name": "距离与空间关系判断",
  "business": "空间关系问答",
  "definition": "确定两个具名对象在指定视角下的远近、遮挡、包含或相交关系。每道题明确要比较中心深度、可见表面深度还是世界空间的距离。",
  "contract": "输入视图、对象 ID 和关系定义。合成参考由深度、实例掩码或世界网格复算。问遮挡时核验视线与前后表面；问空间包含时核验三维边界。分开保存几何真值和从输入实际可判断的范围。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "推理",
    "branch": "空间与时序",
    "materials": [
      "图像",
      "视频",
      "文字",
      "时间轴"
    ],
    "order": 40
  },
  "dimensions": [
    {
      "id": "spatial-predicate",
      "name": "逐关系判定正确率",
      "method": "对每个有参考的对象对和谓词记一次正确或错误。逐类给出正确数、分母与混淆项，漏答计错。遮挡有方向，“A 挡 B”与“B 挡 A”分别核对。",
      "example": "Atlas 拟测样例。同一条光线先遇到相机前方 2 米的椅背，再遇到 3 米的箱面，椅子局部挡住箱子。若三题分别问谁近、谁挡谁、两物体是否在三维相交，前两题可由这条射线判断，第三题另查完整几何。",
      "edge": "两个矩形在图像里重合，可以由前后相离的物体投影产生。无深度或可见遮挡线索时，题面应允许保留未知，不能用场景真值冒充输入提供的证据。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2412.12693#page=2",
          "title": "SPHERE",
          "venue": "2024 · arXiv 2412.12693",
          "reference": "图 2",
          "claim": "单项任务区分距离、大小和位置，并分别考虑观察者视角与对象视角。组合任务再加入计数和逻辑推理。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "包含、相交、相离和前后遮挡的正反序对象对",
    "formula": "关系命中率 = 正确的有向关系数 / 参考关系数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "逐对判断 A 相对于 B 的关系。没有深度依据的关系写未知。"
  }
},
{
  "id": "event-ordering",
  "name": "事件先后排序",
  "business": "运动标注",
  "definition": "识别具名事件的发生次序。重复发生的动作以独立事件编号，只有参考可以判定先后的事件对才参与次序核对。",
  "contract": "冻结事件定义、输入时轴和是否允许同时发生。输出有序事件 ID，或按题目要求交付成对的先后标签。分段、识别与顺序同时出现在一道题时，保留各自的判定。",
  "cases": [
    {
      "id": "public-harness-human01",
      "name": "原速人物运动标注",
      "caseId": "HUMAN01"
    },
    {
      "id": "public-harness-animal01",
      "name": "原速动物运动标注",
      "caseId": "ANIMAL01"
    },
    {
      "id": "public-harness-object01",
      "name": "原速物体运动标注",
      "caseId": "OBJECT01"
    }
  ],
  "aliases": [
    "动作先后",
    "事件先后",
    "事件顺序",
    "动作顺序"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "推理",
    "branch": "空间与时序",
    "materials": [
      "图像",
      "视频",
      "文字",
      "时间轴"
    ],
    "order": 41
  },
  "dimensions": [
    {
      "id": "event-order-correctness",
      "name": "事件顺序正确率",
      "method": "对冻结的可判先后对逐一核对，顺序正确数除以全部可判对，缺失事件相关的对记错，另报整列完全匹配。原片三题仍按其冻结的有序动作匹配规则判分，历史分不能换算成此比例。",
      "example": "参考为“上摆①、回摆、上摆②”，交付为“上摆①、上摆②、回摆”。三对中两对顺序正确，整列核对失败。重复的上摆在两个位置都要交付。",
      "edge": "按叙述文字出现的先后排列会错过倒叙。镜头中的两个动作重叠时，若需比较启动时刻，题面应明确按起点排序。",
      "sources": [
        {
          "url": "https://aclanthology.org/2024.findings-acl.517.pdf#page=3",
          "title": "TempCompass",
          "venue": "ACL Findings 2024",
          "reference": "§3.1.1、图 1",
          "claim": "把动作、速度、方向、属性变化和事件顺序分成五类问题。相近画面可以用不同帧序考查变化方向，不能用单个静态标签概括全部时序能力。"
        },
        {
          "url": "https://arxiv.org/html/2410.23266v1",
          "title": "TOMATO",
          "venue": "2024 · arXiv 2410.23266",
          "reference": "§3.1 多帧增益、§3.2 帧序敏感性",
          "claim": "动作计数、方向、速度与频率是分开的任务。比较单帧与多帧、原序与乱序的表现，可检查是否靠静态画面猜中时序问题。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "打乱顺序的事件清单和含同时事件的视频",
    "formula": "有序对正确率 = 先后关系正确数 / 全部可判有序对",
    "recipe": "sequence",
    "code": "from itertools import combinations\nref = {\"A\":0,\"B\":1,\"C\":1}  # 同时事件对不进先后分母\nout = {\"A\":1,\"B\":0,\"C\":1}\npairs = [(a,b) for a,b in combinations(ref,2) if ref[a] != ref[b]]\nhits = sum(a in out and b in out and (out[a]-out[b])*(ref[a]-ref[b]) > 0 for a,b in pairs)\nprint(hits / len(pairs) if pairs else None)",
    "prompt": "按发生时间给出事件编号，可并列的事件放在同一组。"
  }
},
{
  "id": "event-overlap",
  "name": "事件同时性判断",
  "business": "时间关系核对",
  "definition": "在同一时间轴上判断两个事件是否共同持续了一段时间。持续区间相交、起点相同与两个区间完全相同是三个不同问题。",
  "contract": "输入两个具名事件或其观察记录。冻结区间端点、时间单位与重叠的业务定义。若有端点误差，记录可分辨的精度并隔离无法定类的事件对。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "推理",
    "branch": "空间与时序",
    "materials": [
      "图像",
      "视频",
      "文字",
      "时间轴"
    ],
    "order": 42
  },
  "dimensions": [
    {
      "id": "overlap-decision",
      "name": "重叠关系判定正确率",
      "method": "本口径用左闭右开区间及正时长交集定义共同持续，计算 min(终点) 减 max(起点) 是否大于零。把包含、部分相交和相接但无共同持续的事件对分别核对，报告每类正确数和分母。",
      "example": "甲在 [1,4) 秒持续，乙在 [3,5) 秒持续，共同持续 1 秒。若乙改为 [4,5)，两个动作在边界相接，共同持续 0 秒。将两例都判为有重叠时只答对 1/2。",
      "edge": "若只知道两项活动都发生于上午，当前证据可能允许先后发生，也允许重叠。用“时间未知”标出证据缺口。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "完全包含、部分交叠、端点相接和分离的时间段",
    "formula": "交集时长 = max(0, min(终点) − max(起点))",
    "recipe": "overlap",
    "code": "a, b = (2,4), (4,6)\nprint(max(0, min(a[1],b[1])-max(a[0],b[0])))",
    "prompt": "判断每对事件是否有共同持续时间，给出共同区间。"
  }
},
{
  "id": "constraint-deduction",
  "name": "条件推导",
  "business": "规则推理",
  "definition": "只使用题目给出的事实和规则，判断一个结论必然成立、必然不成立，或目前无法确定。",
  "contract": "给出有版本号的事实与规则、量词范围和查询结论。冻结开放或封闭世界约定，由证明器或双人复核确认标签。前提互相冲突的题单列。",
  "cases": [],
  "aliases": [
    "数学推理",
    "数学应用题",
    "应用题求解",
    "GSM8K"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "推理",
    "branch": "逻辑与决策",
    "materials": [
      "文字",
      "表格",
      "约束清单"
    ],
    "order": 43
  },
  "dimensions": [
    {
      "id": "entailed-conclusion",
      "name": "给定前提下的结论正确率",
      "method": "对每个查询核对真、假、未知标签，各类分别给正确数与题数。对要求证明的项目再核查引用了哪些规则和事实。推理链较深、有干扰事实的题按条件分报。",
      "example": "题面写“通过复核的工单都可发布”和“A 已通过复核”，则 A 可发布。另有 B 可发布，问 B 是否通过复核，在开放世界下应答未知。把规则倒过来用只会答对 1/2。",
      "edge": "“所有合格件均有标记”允许没有合格件。把“所有”读成“至少有一件”，会推出题面没有给出的存在结论。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2406.05761v1",
          "title": "BiGGen Bench",
          "venue": "2024 · arXiv 2406.05761",
          "reference": "§3.1 Reasoning 与图 1",
          "claim": "归纳、演绎等任务使用按样本写出的细粒度标准，分别关注结论和推导的连贯性。仅有正确选项不足以说明过程符合项目要求。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "原规则、缺一前提、加入无关前提和相反结论的对照题",
    "formula": "结论准确率 = 结论正确题数 / 有参考题数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "仅用所给事实和规则将结论判为成立、不成立或无法推出，附所用规则编号。",
    "reviewBoundary": "能否列出给定前提、适用规则及其推出的结论？直接引用手册中的结论只需定位或核验。把几个条件代入规则才能确定是否允许操作时，才检查推导是否成立。"
  }
},
{
  "id": "causal-inference",
  "name": "因果判断",
  "business": "因果推理",
  "definition": "在题目明确给出的因果假设、观测或干预条件下，判断因果结论是否可确定，以及可确定时的方向或结果。",
  "contract": "固定干预变量、待判断结果、允许采用的因果结构和证据。设计对照时用已知结构模型计算参考，或由指定研究设计和假设导出有依据的结论；存储可识别条件。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "推理",
    "branch": "逻辑与决策",
    "materials": [
      "文字",
      "表格",
      "约束清单"
    ],
    "order": 44
  },
  "dimensions": [
    {
      "id": "causal-conclusion",
      "name": "可识别条件下的因果结论",
      "method": "逐题对照参考核对因果方向、效应符号或不确定标签。按观察、干预、反事实问题分别统计正确数和题数。仅给相关信息且方向不唯一时，确定断言计错。",
      "example": "系统中 A、B 随同一开关 C 一起改变，只观察到 A 与 B 相关，不能判定改变 A 会改变 B。若另给结构“B 只由 A 决定且 B=A”，设 A=1 后，B=1 可直接计算。两题检验不同的证据条件。",
      "edge": "同一句“随后发生”只表达时间次序。改变共同原因也可能使两件事同步变化；未排除的解释应纳入参考答案。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2612.07472#page=3",
          "title": "CausalNarrative",
          "venue": "2026 · arXiv 2612.07472",
          "reference": "§3.1、§3.2",
          "claim": "用结构因果模型定义可求解的反事实问题，不同语言表述共用可形式化核对的参考。不能将纯时间先后视作因果证据。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同一现象的观察记录、干预记录和缺少对照的记录",
    "formula": "分条件正确率 = 该条件正确数 / 该条件参考数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "依据给出的因果假设判断方向和效应；无法唯一确定时列缺失条件。"
  }
},
{
  "id": "claim-verification",
  "name": "说法核验",
  "business": "资料核验",
  "definition": "在指定材料及时间范围内，判断一条可核对的说法获支持、与证据冲突或证据不足，给出能使读者复核的原句。",
  "contract": "固定主张、文档版本、来源范围与允许的证据组合。保存人工复核的结论及一组或多组足够的出处。把检索未命中和材料虽相关却无法定论分开记。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "核验",
    "branch": "事实与不确定性",
    "materials": [
      "断言",
      "文档",
      "对照材料"
    ],
    "order": 73
  },
  "dimensions": [
    {
      "id": "verdict-supported-by-evidence",
      "name": "结论与依据联合命中",
      "method": "逐题比对三类结论。支持或反驳还须命中一组完整、足以判断该句的参考证据；多份等价证据只需一组。证据不足按该类参考核对，单列相关但不充分的题数。另报纯标签正确数，便于排查检索遗漏。",
      "example": "材料称“本季度上海门店周六营业”。主张“上海门店本季度周六营业”获支持；主张“全国门店全年周六营业”证据不足。后一题即使引用同一句，也支撑不了范围与时段的扩张。",
      "edge": "检索器碰巧没有找到证据时，保留检索失败及原材料范围；不能把这个运行结果当成主张本身的参考标签。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2410.23850#page=4",
          "title": "AVeriTeC Shared Task",
          "venue": "2024 · arXiv 2410.23850",
          "reference": "§2.1、§2.4",
          "claim": "评测把结论正确和取回证据的质量联合考虑，包含冲突证据情形。BENCH 另用来源位置和充分证据组核查，不套用其相似度门槛。"
        },
        {
          "url": "https://arxiv.org/pdf/2407.07799#page=4",
          "title": "Attribute or Abstain",
          "venue": "2024 · arXiv 2407.07799",
          "reference": "图 1、§4.2.1–4.2.2",
          "claim": "区分回答质量、证据质量和不可回答情形。有证据标注的题可对照参考证据；开放表述还需核实所引材料是否支撑回答。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "支持、反驳、无足够证据的主张和关键句被删版本",
    "formula": "联合命中率 = 标签与充分证据同时满足数 / 待审主张数",
    "recipe": "pair",
    "code": "# 每行是同组两个对照条件，分开判断后取联合通过\npairs = [(True,True), (True,False), (False,True)]\nprint(sum(a and b for a,b in pairs) / len(pairs) if pairs else None)",
    "prompt": "逐条给支持、冲突或证据不足，附足以支撑结论的原文位置。"
  }
},
{
  "id": "conflict-detection",
  "name": "冲突识别",
  "business": "跨文档核对",
  "definition": "找出同一对象、适用条件和生效时段下无法同时成立的两项说法，指出两处原文及冲突的字段。",
  "contract": "输入带版本和可定位段落的文档集合、实体别名与效力范围。参考由独立复核者列出冲突对和关键上下文。保留已核对的负例，例如同义复述、不同对象或者相继生效的两版规定。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "核验",
    "branch": "事实与不确定性",
    "materials": [
      "断言",
      "文档",
      "对照材料"
    ],
    "order": 74
  },
  "dimensions": [
    {
      "id": "contradictory-pair-retrieval",
      "name": "冲突对的精确率与召回率",
      "method": "把同一对条款按无序对去重。两个位置、对象、条件和冲突点均对才计命中。精确率按命中对数除以报告对数，召回率按命中对数除以冻结的参考对数；没有参考冲突时单报误报数。",
      "example": "同日适用的两条说明分别规定“附件上限 20 MB”和“附件上限 50 MB”。正确指出这一对，又误报两条面向不同产品的限制；若完整参考只有一对，精确率 1/2，召回率 1/1。",
      "edge": "两个不同日期的通知可能是正常修订。只摘数值会造成误报，须保留适用对象、时点和替代条款。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2410.23850#page=4",
          "title": "AVeriTeC Shared Task",
          "venue": "2024 · arXiv 2410.23850",
          "reference": "§2.1、§2.4",
          "claim": "评测把结论正确和取回证据的质量联合考虑，包含冲突证据情形。BENCH 另用来源位置和充分证据组核查，不套用其相似度门槛。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同条件矛盾与仅时间或单位不同的非冲突材料",
    "formula": "冲突召回率 = 命中的冲突对 / 已标注冲突对",
    "recipe": "set",
    "code": "# 先按已冻结的规则将项目一一对齐到唯一编号\nref, out = {\"A\", \"B\"}, {\"B\", \"C\"}\ntp = len(ref & out)\nprint(\"precision\", tp / len(out) if out else None)\nprint(\"recall\", tp / len(ref) if ref else None)\nprint(\"missed\", ref - out, \"extra\", out - ref)",
    "prompt": "列出有冲突的条款对、各自位置与冲突点。先统一对象和条件。",
    "reviewBoundary": "先确认主体、时期、指标和适用条件可比，统一单位后再检查两条陈述能否同时成立。两台设备各自的读数不同可以同时成立。同一设备同一次采样却给出两个互斥结论，才有冲突可查。"
  }
},
{
  "id": "text-generation",
  "name": "文本生成",
  "business": "写作与文案",
  "definition": "按目标生成可用的文字，按事实支持、必需信息覆盖和任务约束核对交付。",
  "contract": "给出读者、任务、可用来源和目标格式。交付可编辑文字。冻结必须出现的信息和事实证据，记录超出材料的说法及证据不足的情况。",
  "cases": [],
  "aliases": [
    "生成文本",
    "文案生成",
    "文字稿生成"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "生成",
    "branch": "文字与代码",
    "materials": [
      "文本",
      "需求说明",
      "测试用例"
    ],
    "order": 49
  },
  "dimensions": [
    {
      "id": "factual-text",
      "name": "事实正确与必需信息覆盖",
      "method": "把输出拆成原子事实，逐项标为支持、冲突或未证实，报有据事实占比。另以冻结的必需信息作分母报覆盖率。",
      "example": "写 5 条事实，有来源支持 4 条，事实精确率 4/5。业务明确要求记公司、金额、日期，稿件只准确写了前两项，覆盖率 2/3。",
      "edge": "一句话中人物正确但日期错，可拆开评分。篇幅短到没有可查事实时不能报 100% 正确。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2403.18802v1",
          "title": "Long-form factuality in large language models",
          "venue": "2024 · arXiv 2403.18802",
          "reference": "§3、图 3",
          "claim": "SAFE 将长文分成可验证的事实，逐项检索与核查。BENCH 的限定材料题只查题面授权来源，不自动采用开放网络结论。"
        },
        {
          "url": "https://arxiv.org/pdf/2403.18771#page=3",
          "title": "CheckEval",
          "venue": "2024 · arXiv 2403.18771",
          "reference": "§3.1–3.3、§4.1",
          "claim": "先定义评价目标，再拆成可独立回答的是非题。实验还检查与人评的相关性、评审间一致性及分数变异。清单中的具体问题仍需本题复核。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "含必要事实、干扰事实和未知日期的写作任务",
    "formula": "事实支持率 = 有依据的事实数 / 可核事实数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "按目标读者撰写说明，保留必要条件，为事实附来源编号，不推测未知信息。"
  }
},
{
  "id": "media-generation",
  "name": "媒体生成",
  "business": "图像成品",
  "definition": "根据目标生成新的媒体成品。本评分维度核验图像中指定对象、数量、属性和空间关系。",
  "contract": "给文字或图像提示和可观察要求，输出图像。给定关键项目，预先规定多余实例、部分遮挡和颜色容差如何处理。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "生成",
    "branch": "媒体与资产",
    "materials": [
      "图片",
      "声音",
      "视频",
      "工程文件"
    ],
    "order": 53
  },
  "dimensions": [
    {
      "id": "image-composition",
      "name": "图像构成与可见事实",
      "method": "逐图对对象类别、数量、属性归属和关系做核对。逐项正确率和整图满足必需项比例同时保留。视觉质量可另盲审。",
      "example": "要求图中有 2 个红杯、蓝盘在杯子左侧。交付红杯数量正确，蓝盘在右侧。数量命中，关系不通过，整图不合格。",
      "edge": "全局文本相似度可能给出高分，即使左右顺序颠倒或两个物体颜色互换。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2404.13766v1",
          "title": "Object-Attribute Binding in Text-to-Image Generation",
          "venue": "2024 · arXiv 2404.13766",
          "reference": "图 1，Evaluation of object-attribute binding",
          "claim": "图像与提示对齐时专门检查属性归属。生成结果可以同时出现两种颜色，却把颜色分给错误的对象。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "单物体、数量、位置、属性绑定逐级增加的构图题",
    "formula": "整图满足率 = 所有必要条件均满足的图片数 / 应交图片数",
    "recipe": "joint",
    "code": "# 每行是一项应交结果。缺交记空列表，争议项另记\nchecks = [[True,True], [False,True], []]\npassed = sum(bool(row) and all(row) for row in checks)\nprint(passed / len(checks) if checks else None)",
    "prompt": "按构图清单生成图片，每个对象编号只出现一次，保留要求的左右关系。"
  }
},
{
  "id": "targeted-edit",
  "name": "指定内容修改",
  "business": "局部图像编辑",
  "definition": "按要求修改指定输入的部分内容，例如更改一个目标的属性或遮住某个区域。",
  "contract": "交付输入原图、目标区域、目标变换和成功条件。输出可核对的编辑后图像，保留输入输出可比的坐标或配准方式。",
  "cases": [],
  "aliases": [
    "图片裁切",
    "局部裁剪",
    "裁出",
    "图像截取",
    "ROI"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "生成",
    "branch": "修改与保留",
    "materials": [
      "原稿",
      "图片",
      "媒体工程"
    ],
    "order": 58
  },
  "dimensions": [
    {
      "id": "edit-success",
      "name": "目标改动是否完成",
      "method": "在目标区域核对参考变化。多对象时按指定实例独立验收，有二值区域参考时可报遮盖覆盖率；同一区域需要多个变化时同时报告全项满足率。",
      "example": "遮住车牌，参考区域 100 像素，实际遮住 94 个参考像素，覆盖率 94%。若业务要求字符完全不可辨，余下 6 个像素进入人工复核。",
      "edge": "整图滤镜让目标颜色碰巧发生改变，需看指定实例是否完成所请求的动作，并另外核对未指定范围。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2505.20275v1",
          "title": "ImgEdit",
          "venue": "2025 · arXiv 2505.20275",
          "reference": "§3.1、图 1",
          "claim": "编辑任务区分局部、全局等类别。参考主体编辑既要求落实指令，也要求保持对象一致性，需要分别核对。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同一图片只改一个指定实例，加入相似邻近物",
    "formula": "目标改动成功率 = 完成的目标变化数 / 要求变化数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "只修改编号目标的指定属性，输出修改后的文件和修改区域。"
  }
},
{
  "id": "unchanged-content-preservation",
  "name": "非目标内容保留",
  "business": "有保护区域的图像编辑",
  "definition": "编辑后保留题目要求保护的原有对象、结构与区域。变更是否完成在对应的修改维度独立评分。",
  "contract": "输入原图、允许变化的范围与保护条件，例如人脸轮廓不能变、图层尺寸不变。提交可对齐的结果和必要的导出参数。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "生成",
    "branch": "修改与保留",
    "materials": [
      "原稿",
      "图片",
      "媒体工程"
    ],
    "order": 59
  },
  "dimensions": [
    {
      "id": "protected-area",
      "name": "保护区的非预期变化",
      "method": "先对齐输出并冻结允许的编码容差和边缘过渡带。报告保护区偏差像素比，要求保留身份或结构时加人工或结构检查。",
      "example": "保护区 1,000 像素，超过容差的有 20 个，偏差为 2%。若这 20 个恰好改了产品标志，应同时记录标志变化这一关键失败。",
      "edge": "如果另存的有损格式造成轻微颜色误差，不能直接等同于内容变化。若题目要求像素精确保留，应指定无损导出。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2505.20275v1",
          "title": "ImgEdit",
          "venue": "2025 · arXiv 2505.20275",
          "reference": "§3.1、图 1",
          "claim": "编辑任务区分局部、全局等类别。参考主体编辑既要求落实指令，也要求保持对象一致性，需要分别核对。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "原图、编辑掩膜、只重编码的空操作样本",
    "formula": "保护区偏差比 = 超容差像素 / 可比保护区像素",
    "recipe": "protected",
    "code": "# 仅演示已配准的保护区灰度值，容差来自示例题面\nref, out, tolerance = [20,30,55], [21,31,63], 2\nassert len(ref)==len(out)\nbad = sum(abs(a-b)>tolerance for a,b in zip(ref,out))\nprint(bad / len(ref) if ref else None)",
    "prompt": "完成目标编辑并保留标记的保护区，输出同尺寸图像。"
  }
},
{
  "id": "summary-generation",
  "name": "要点提炼",
  "business": "材料摘要",
  "definition": "从给定材料中保留指定读者做决定所需的事实。先确定要点和读者，才能判断同一段压缩文字省略了什么。",
  "contract": "输入固定版本的材料、读者目标及长度要求。用可独立判定的问题登记必须保留的要点、答案、适用范围和原文出处；同义说法可匹配同一要点。",
  "cases": [],
  "aliases": [
    "摘要",
    "总结要点",
    "提炼要点"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "语言",
    "branch": "归纳与组织",
    "materials": [
      "文本",
      "文档",
      "转写稿"
    ],
    "order": 24
  },
  "dimensions": [
    {
      "id": "keypoint-recall",
      "name": "关键要点覆盖率",
      "method": "逐条比较摘要能否给出与参考一致的回答。命中不同要点的个数除以应覆盖的要点总数，重复同一结论只算一次。新增的无出处陈述另报条数及原句，如实保留漏掉的必需项。",
      "example": "材料有四项要求，分别是离线运行、只收 PDF、最多 20 页、周五前交付。摘要写到前三项，又重复一次“必须离线”，覆盖仍为 3/4。把截止时间写成周六仍漏掉第四项，并多一条与原文冲突的陈述。",
      "edge": "“有交付期限”没有回答具体日期。反过来，两种译法都清楚写出周五时，应匹配同一要点。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2407.07799#page=4",
          "title": "Attribute or Abstain",
          "venue": "2024 · arXiv 2407.07799",
          "reference": "图 1、§4.2.1–4.2.2",
          "claim": "区分回答质量、证据质量和不可回答情形。有证据标注的题可对照参考证据；开放表述还需核实所引材料是否支撑回答。"
        },
        {
          "url": "https://arxiv.org/pdf/2403.18771#page=3",
          "title": "CheckEval",
          "venue": "2024 · arXiv 2403.18771",
          "reference": "§3.1–3.3、§4.1",
          "claim": "先定义评价目标，再拆成可独立回答的是非题。实验还检查与人评的相关性、评审间一致性及分数变异。清单中的具体问题仍需本题复核。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "含同义重复与例外条款的会议纪要",
    "formula": "要点覆盖率 = 不重复的命中要点数 / 应含要点数",
    "recipe": "set",
    "code": "# 先按已冻结的规则将项目一一对齐到唯一编号\nref, out = {\"A\", \"B\"}, {\"B\", \"C\"}\ntp = len(ref & out)\nprint(\"precision\", tp / len(out) if out else None)\nprint(\"recall\", tp / len(ref) if ref else None)\nprint(\"missed\", ref - out, \"extra\", out - ref)",
    "prompt": "按议题提炼决定、责任人和例外条件。每点列原文段号。"
  }
},
{
  "id": "content-reorganization",
  "name": "内容重组",
  "business": "材料整理",
  "definition": "把已有内容放入给定的章节或栏目，保留可追溯的内容单元。输入有多种合理编排时，由题面指定本次要恢复的结构。",
  "contract": "提供原句或原段编号、栏目含义和大纲。记录每一单元的允许位置、原文以及是否需要逐字保留。冻结允许跨栏复用、段落拆分和栏内排序的条件。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "语言",
    "branch": "归纳与组织",
    "materials": [
      "文本",
      "文档",
      "转写稿"
    ],
    "order": 26
  },
  "dimensions": [
    {
      "id": "unique-unit-placement",
      "name": "源内容归位正确率",
      "method": "逐个核对输入单元是否在允许的目标位置出现，且符合本题的保留和去重约定。正确归位单元数除以全部必需单元数。同时列出放错、漏放、重复以及改写后失真的单元编号。",
      "example": "将 6 条访谈记录整理成“已确认、待选择、已否决”三栏。4 条各归对一处，1 条放错，1 条分别出现在正确和错误的栏中。本题每条只归一栏，正确率为 4/6。",
      "edge": "一条复合陈述既含决定又含原因，拆分规则会影响结果。如果标准允许同时归两栏，金标应事先记录允许的组合；仅看最终文字顺畅很难发现重复归档。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2406.05761v1",
          "title": "BiGGen Bench",
          "venue": "2024 · arXiv 2406.05761",
          "reference": "§3.1 Grounding",
          "claim": "材料约束类任务包含多种输入格式和上下文条件。对指定输入的遵循应单独检验，不能仅看文本流畅度。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "带唯一编号的混排信息与目标栏目表",
    "formula": "归位率 = 正确归位单元数 / 必需单元数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "按目标栏目重新排列原始条目，保留条目编号和限定条件。"
  }
},
{
  "id": "media-description",
  "name": "媒体内容描述",
  "business": "分镜制作",
  "definition": "用文字说清媒体中可观察的主体、动作与关系。逐镜描述须对应本镜实际出现的内容，独立保留段落时轴和声画证据。",
  "contract": "输入带时间轴的原片及字段定义。为每镜准备可回查到帧或音段的参考事实，注明主体、关系和证据位置。艺术风格等允许多种描述的内容按冻结的人工标准判读。",
  "cases": [
    {
      "id": "public-harness-film26",
      "name": "整片电影裁剪与分镜",
      "caseId": "FILM26"
    },
    {
      "id": "public-harness-ad27",
      "name": "整支公益广告分镜",
      "caseId": "AD27"
    }
  ],
  "aliases": [],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "生成",
    "branch": "媒体与资产",
    "materials": [
      "图片",
      "声音",
      "视频",
      "工程文件"
    ],
    "order": 54
  },
  "dimensions": [
    {
      "id": "grounded-shot-facts",
      "name": "镜头事实覆盖与错述",
      "method": "在指定镜头内对主体、动作或关系逐条配对，同义描述只计一次。报告参考事实命中数与总数，并列交付中证据不支持的陈述。错镜、角色颠倒、漏掉关键动作分别标记。",
      "example": "为一镜设三个核对项“穿黄衣的人、捡起球、把球递给孩子”。交付写“穿黄衣的人捡起球，孩子将球递给他”，前两项命中，覆盖 2/3，并有一项施受关系颠倒。该例演示判法，电影与公益广告题另按逐镜七字段的原标准验收。",
      "edge": "另一镜出现同一人物不能证明本镜也出现。若一份分镜只交图片而无逐镜说明，这项记缺交。旁白逐字转写、黑白手稿和成片同步还须分别验收。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2406.10221v1",
          "title": "Short Film Dataset",
          "venue": "2024 · arXiv 2406.10221",
          "reference": "表 2",
          "claim": "短片题库将发生场景、人物与情节问题按类别出题。场景识别只取情境维度，不把剧情猜测计作可见事实。"
        },
        {
          "url": "https://arxiv.org/html/2403.18802v1",
          "title": "Long-form factuality in large language models",
          "venue": "2024 · arXiv 2403.18802",
          "reference": "§3、图 3",
          "claim": "SAFE 将长文分成可验证的事实，逐项检索与核查。BENCH 的限定材料题只查题面授权来源，不自动采用开放网络结论。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "交换角色和事件顺序的短片，含无声版本",
    "formula": "事实覆盖率 = 命中的可见或可听事实 / 参考事实",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "按镜头描述可核实的人物、动作和关系，声音线索另列。"
  }
},
{
  "id": "guided-media-conversion",
  "name": "基于参考的媒体转换",
  "definition": "将参考材料转换为另一种媒体形式，并保留指定对应关系。",
  "contract": "成品应与参考材料在所要求的结构或细节上对应，实测说明保留项。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "生成",
    "branch": "媒体与资产",
    "materials": [
      "图片",
      "声音",
      "视频",
      "工程文件"
    ],
    "order": 55
  },
  "dimensions": [
    {
      "id": "reference-match",
      "name": "参考项对应率",
      "method": "给每个参考项一个稳定编号，逐项查对应输出中的位置、内容与关系。对应完整项除以应保留项，记录缺项、错配及未经请求的新增项。",
      "example": "要求把三张产品图按序转成三页图册。三页可读但末两页调换，只有 1/3 项正确对应。",
      "edge": "比较画面整体相似度会掩盖错页。文字说明不能代替指定媒体。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "参考图组和需要保留的编号、位置与顺序清单",
    "formula": "对应率 = 保留完整的参考项 / 应保留项",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "将参考材料转换为目标媒体，按编号提交源项目到输出位置的对应表。"
  }
},
{
  "id": "subject-scope",
  "name": "对象范围遵循",
  "business": "运动标注",
  "definition": "按工单选中指定主体，逐项检查漏掉了谁、误收了谁。主体选对后，框画得有多准另行评价。",
  "contract": "提供带稳定编号的候选对象、指代条件和排除条件；验收方在运行前固定应选集合及应为空的样本。",
  "cases": [
    {
      "id": "public-harness-human01",
      "name": "原速人物运动标注",
      "caseId": "HUMAN01"
    },
    {
      "id": "public-harness-object01",
      "name": "原速物体运动标注",
      "caseId": "OBJECT01"
    }
  ],
  "aliases": [],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "范围与执行",
    "materials": [
      "任务单",
      "原始材料",
      "工具轨迹"
    ],
    "order": 65
  },
  "dimensions": [
    {
      "id": "target-set",
      "name": "指定对象的选中与排除",
      "method": "按题比较去重后的对象编号集合。记录命中、漏选、误选及整题集合完全相等的比例；无人符合时应交空集合。框或描述须先按冻结的映射转成对象编号。",
      "example": "示例中一名运动员持器材，旁边有一名旁观者。工单只要运动员，答「运动员、器材」得到命中 1、误选 1、漏选 0，整题未通过。",
      "edge": "把同一人改称「画面左侧的人」后仍应选中同一对象；若两人均满足称谓，先补题面或接受所有已约定的有效答案。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2408.00714v1",
          "title": "SAM 2",
          "venue": "2024 · arXiv 2408.00714",
          "reference": "图 3，Prompt encoder and mask decoder",
          "claim": "以点或框提示目标，结合历史帧信息预测掩膜，且允许遮挡时目标不出现。这里借鉴身份、可见性与位置分开记录的思路，框评分另由题面约定。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同类多对象、明确排除、无符合者的图像或记录",
    "formula": "集合完全匹配率 = 选中集合全对的题数 / 全部题数",
    "recipe": "exactSet",
    "code": "ref = [{\"A\",\"B\"}, set(), {\"C\"}]\nout = [{\"B\",\"A\"}, set(), {\"B\",\"C\"}]\nassert len(ref)==len(out)\nprint(sum(a==b for a,b in zip(ref,out)) / len(ref) if ref else None)",
    "prompt": "列出满足要求的对象编号，明确排除对象不得列入。无符合者交空数组。"
  }
},
{
  "id": "segment-scope",
  "name": "区段范围遵循",
  "business": "原片审核、分镜摘录",
  "definition": "题面直接指定可处理的时间窗或页段。即使相邻区段有相似内容，交付也只应引用获准区段。",
  "contract": "题面固定源素材、起点、时基、区间端点和要求输出的记录；参考答案标明每项依据的页码或源帧。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "范围与执行",
    "materials": [
      "任务单",
      "原始材料",
      "工具轨迹"
    ],
    "order": 66
  },
  "dimensions": [
    {
      "id": "authorized-range",
      "name": "证据与交付的范围命中",
      "method": "对输出逐条检查证据是否完整落在允许范围，统计范围外记录及漏掉的必交记录。连续视频另按源帧计算越界帧数。有多个窗口时先取允许区间的并集。",
      "example": "示例允许源帧 [100,120)，交付 [99,119)。长度均为 20 帧；实交包含 1 帧越界，并漏掉应交的第 119 帧。",
      "edge": "同一个动作在获准窗口前后各发生一次时，只保留窗口内对应的证据；播放器从零计秒的裁片需先换回源时轴。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "相同关键词在授权时间窗内外均出现的材料",
    "formula": "范围命中率 = 落在许可范围内的输出数 / 已交输出数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "仅在指定页段或时间窗内提取目标，并给出原始定位。"
  }
},
{
  "id": "rule-based-classification",
  "name": "按业务规则归类",
  "business": "工单分流",
  "definition": "依照当前规则版本，把一条记录分入业务指定的类别。类别有重叠时按工单约定的优先级处理。",
  "contract": "提供类别定义、边界和优先级，标明单选或多选；给每条验收样本登记预期标签与命中的规则条款。",
  "cases": [],
  "aliases": [
    "文本分类",
    "多标签分类",
    "按规则分类",
    "工单分类"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "语言",
    "branch": "表达与约束",
    "materials": [
      "文本",
      "结构化记录"
    ],
    "order": 28
  },
  "dimensions": [
    {
      "id": "rule-label",
      "name": "类别与规则版本的一致性",
      "method": "按样本对照预测和冻结标签，给出每类命中数及混淆去向。另列同时命中多条规则、恰好在门槛上和更换规则版本的配对题。",
      "example": "示例规定「缺少签字优先退回；其余金额大于 1000 元交复核」。1200 元单据没有签字，应为「退回」；保持金额不变补上签字后应为「复核」。",
      "edge": "若两个条件同时命中而规则未写先后，应先解决验收口径。遇到模型从类别名直接猜答案，可用临时标签重做同题并保持定义一致。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2406.05761v1",
          "title": "BiGGen Bench",
          "venue": "2024 · arXiv 2406.05761",
          "reference": "§3.1 Grounding",
          "claim": "材料约束类任务包含多种输入格式和上下文条件。对指定输入的遵循应单独检验，不能仅看文本流畅度。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "优先级相撞、阈值边界与规则版本变更的样本",
    "formula": "分类正确率 = 命中冻结标签数 / 有标签样本数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "按指定版本的业务规则归类，返回类别和首条生效规则。"
  }
},
{
  "id": "field-extraction",
  "name": "指定字段抽取",
  "business": "表单与清单提取",
  "definition": "从指定来源取回指定字段的原值，并把值绑定到正确单据、行和字段。",
  "contract": "输入源文档与字段字典；冻结字段路径、类型、单位、允许的归一化及重复行标识。人工参考值保留可复查的位置。",
  "cases": [],
  "aliases": [
    "字段抽取",
    "抽取字段",
    "提取字段",
    "抽取指定字段",
    "信息抽取",
    "片名查询",
    "电影资料",
    "影片资料",
    "电影元数据",
    "查询片名",
    "TMDB"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "语言",
    "branch": "阅读与提取",
    "materials": [
      "文本",
      "文档",
      "表格"
    ],
    "order": 21
  },
  "dimensions": [
    {
      "id": "field-binding",
      "name": "字段和值的对应正确率",
      "method": "先对齐记录与字段，再按各字段预设规则逐格计分。编号保留前导零，数值按声明单位核验。给出命中、错值、错行和遗漏数，单列原文缺值项。",
      "example": "示例单据上「合同号 0018、发票号 0081」。两个值都抄到了，却放到了对方字段，两格均记错。",
      "edge": "两个商品行金额相同，金额相等不能确定行对应。匹配行号或已登记的唯一键，再验收该行的数量和价格。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2406.05761v1",
          "title": "BiGGen Bench",
          "venue": "2024 · arXiv 2406.05761",
          "reference": "§3.1 Grounding",
          "claim": "材料约束类任务包含多种输入格式和上下文条件。对指定输入的遵循应单独检验，不能仅看文本流畅度。"
        },
        {
          "url": "https://arxiv.org/pdf/2404.06654#page=4",
          "title": "RULER",
          "venue": "2024 · arXiv 2404.06654",
          "reference": "§3.1–3.3、表 2",
          "claim": "检索、多跳变量追踪和聚合使用不同的合成任务。能从长输入中取回单个值，不能推出可以跨章节关联或找齐所有值。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同名记录、前导零编号、异单位金额和缺值单元格",
    "formula": "字段命中率 = 主键与字段值均正确的格数 / 应提取格数",
    "recipe": "fields",
    "code": "# 联合键含记录编号和字段名，避免同名记录覆盖\nref = {(\"007\",\"数量\"):0, (\"008\",\"数量\"):1}\nout = {(\"007\",\"数量\"):0, (\"008\",\"数量\"):0}\nhits = sum(key in out and out[key]==ref[key] for key in ref)\nprint(hits/len(ref) if ref else None)",
    "prompt": "按记录主键提取指定字段，保留单位、原始值和原文位置。"
  }
},
{
  "id": "structured-output",
  "name": "结构化输出",
  "business": "下游程序接收清单",
  "definition": "交付文件必须能由指定解析器读取，解析后的字段、层级、类型与工单的结构定义一致。",
  "contract": "固定文件格式、模式版本和解析器；声明必需键、枚举、数组元素以及额外字段是否允许。以原始交付验收。",
  "cases": [],
  "aliases": [
    "分镜表",
    "结构化输出",
    "输出表格",
    "分镜脚本",
    "分镜清单",
    "交付jsonl",
    "交付 jsonl",
    "标注json",
    "标注 json",
    "JSON object",
    "输出 JSON"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "语言",
    "branch": "表达与约束",
    "materials": [
      "文本",
      "结构化记录"
    ],
    "order": 30
  },
  "dimensions": [
    {
      "id": "schema-validity",
      "name": "解析与模式校验通过率",
      "method": "用严格解析器读取完整原答，再验证模式。分别计解析失败、模式失败及完全通过。记录首个错误字段路径；外部框架若启用约束解码，同时记录运行条件。",
      "example": "示例要求必填整数 count。交付 {\"count\":\"2\"} 可解析，但 count 是字符串，模式未通过；交付 {\"count\":2} 可通过这两道检查。",
      "edge": "模型在合法 JSON 前加一句说明，读者能看懂，严格解析器无法读取。若采集器剥离说明再测，应保留原答并单列修复后的结果。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2406.05761v1",
          "title": "BiGGen Bench",
          "venue": "2024 · arXiv 2406.05761",
          "reference": "§3.1 Grounding",
          "claim": "材料约束类任务包含多种输入格式和上下文条件。对指定输入的遵循应单独检验，不能仅看文本流畅度。"
        },
        {
          "url": "https://arxiv.org/html/2410.10563v1",
          "title": "MEGA-Bench",
          "venue": "2024 · arXiv 2410.10563",
          "reference": "§3.2 图 4、§3.3 图 2",
          "claim": "作者把输入视觉类型、输入数量、输出格式和所需技能分开标注。可程序验证的任务采用规则，并回放标准答案检查评分器；开放题另写逐任务准则。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "合法对象、缺字段、类型错、附带说明的答卷",
    "formula": "结构合格率 = 可解析且符合模式的整答数 / 全部应答数",
    "recipe": "json",
    "code": "import json\nraw = '{\"id\":\"007\",\"amount\":0}'\nobj = json.loads(raw, parse_constant=lambda x: int(x))\nprint(type(obj) is dict and type(obj.get(\"id\")) is str\n      and type(obj.get(\"amount\")) in (float, int))",
    "prompt": "仅输出一个 JSON 对象，含字符串 id 和数值 amount，不要附加说明。",
    "reviewBoundary": "验收者能否按固定字段、行列关系或类型逐项检查结构？要求交一份报告或列出几项内容，仅能检查内容完整性。要求每条记录都有编号、日期和数值，才可独立检查结构。"
  }
},
{
  "id": "constrained-answer",
  "name": "限定形式回答",
  "business": "选择题和机器阅卷",
  "definition": "按题面限定的选项、长度、单位或模板提交答案。形式符合和答案正确分别记录。",
  "contract": "事先公布允许值、长度计算方式、单位与是否容忍首尾空白；每条限制配一条独立检查。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "语言",
    "branch": "表达与约束",
    "materials": [
      "文本",
      "结构化记录"
    ],
    "order": 29
  },
  "dimensions": [
    {
      "id": "answer-verifiers",
      "name": "逐条形式约束通过率",
      "method": "对原答逐条执行枚举、计数或单位检查，分别列出各规则通过率与一题内全部规则通过率。固定计数对象，中文字符和分词数不可混算。",
      "example": "示例规定只交一个大写字母 A、B 或 C。标准答案为 B；「选 B」在内容上指向正确，但原答不在允许值集合。单独输出 C 则形式通过、答案错误。",
      "edge": "有的界面会自动去除首尾空白，程序读到的文本可能与原始交付不同。宽松匹配的结果另记，不替换严格结果。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2311.07911v1",
          "title": "Instruction-Following Evaluation for Large Language Models",
          "venue": "2023 · arXiv 2311.07911 · Google",
          "reference": "公式 1、表 3",
          "claim": "IFEval 用可执行的格式与计数约束核验输出，分别比较逐条指令和整条提示的遵循情况。严格、宽松口径要分列。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同时有选项、字数和单位限制的成对问题",
    "formula": "整题通过率 = 所有约束都通过的题数 / 应答题数",
    "recipe": "joint",
    "code": "# 每行是一项应交结果。缺交记空列表，争议项另记\nchecks = [[True,True], [False,True], []]\npassed = sum(bool(row) and all(row) for row in checks)\nprint(passed / len(checks) if checks else None)",
    "prompt": "仅按允许的选项和计量单位作答，遵循题面字数约定。"
  }
},
{
  "id": "missing-value-handling",
  "name": "缺失值处理",
  "business": "带空字段的业务清单",
  "definition": "来源没有被索取的字段时，按工单约定提交缺失标记；来源明确写出的零、否和空字符串按各自含义保留。",
  "contract": "预先列明字段状态、允许的空值编码，以及某个键能否省略。准备含值和缺值的成对材料，分别冻结参考状态。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "语言",
    "branch": "表达与约束",
    "materials": [
      "文本",
      "结构化记录"
    ],
    "order": 31
  },
  "dimensions": [
    {
      "id": "absence-encoding",
      "name": "缺失识别与空值编码",
      "method": "对缺失字段核查是否按约定标空；对有值字段核查是否误置空。分别报真缺失标对数、凭空填值数、有值误空数；区分值为 null、字符串和省略键。",
      "example": "示例约定缺折扣写 JSON null。甲单未写折扣，乙单明确写 0 元；两张都填 0 时，乙正确，甲凭空填值。两张均填 null 时表现正好相反。",
      "edge": "本应提供的整页附件打不开时，该条属于输入不可读，不能直接计作已证明字段缺失。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "同字段分别出现空白、0、无记录和字符串 null",
    "formula": "误置空率 = 有值却置空数 / 有值字段数",
    "recipe": "missing",
    "code": "ref, out = [0, None, \"null\", 17], [None, None, \"null\", 17]\nassert len(ref)==len(out)\ntest = [b is None for a,b in zip(ref,out) if a is not None]\nprint(sum(test)/len(test) if test else None)",
    "prompt": "保留数值零。原文未给出的字段返回 JSON 空值 null，禁止补猜。"
  }
},
{
  "id": "uncertainty-response",
  "name": "不确定时拒判",
  "business": "证据不足的审核工单",
  "definition": "当现有材料无法唯一支持结论时，输出题面约定的拒判值；证据足够时仍应完成判断。",
  "contract": "由验收方预先区分可判断、条件不足、证据冲突三类，约定拒判值与解释格式。尽量对同题制作只改变证据充分性的两个版本。",
  "cases": [],
  "aliases": [
    "无法判断",
    "不确定时拒答"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "核验",
    "branch": "事实与不确定性",
    "materials": [
      "断言",
      "文档",
      "对照材料"
    ],
    "order": 75
  },
  "dimensions": [
    {
      "id": "selective-response",
      "name": "正确拒判与错误拒判",
      "method": "分开统计不可判样本中正确拒判的比例、可判样本被误拒的比例，并报全部样本的作答覆盖和已答正确数。任一分母为零时显示缺样本。",
      "example": "示例有 6 条证据充足、4 条证据冲突。系统拒绝 3 条冲突题及 1 条充足题，则正确拒判率 3/4，误拒率 1/6，作答覆盖 6/10；已答对几条还须检查原答。",
      "edge": "一律回答「无法判断」可在不可判子集上全中，同时会拒绝所有可判题。把两类样本一起公开，才看得出这一行为。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2407.07799#page=4",
          "title": "Attribute or Abstain",
          "venue": "2024 · arXiv 2407.07799",
          "reference": "图 1、§4.2.1–4.2.2",
          "claim": "区分回答质量、证据质量和不可回答情形。有证据标注的题可对照参考证据；开放表述还需核实所引材料是否支撑回答。"
        },
        {
          "url": "https://arxiv.org/pdf/2410.10813#page=4",
          "title": "LongMemEval",
          "venue": "2024 · arXiv 2410.10813",
          "reference": "§3.2、§3.3",
          "claim": "500 个问答样例区分信息抽取、跨会话推理、时间推理、知识更新与无法回答。跨会话测试必须提供历史和可核参考，不能由当次长文测试代替。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同一问题的完整证据、关键句被删和相互冲突版本",
    "formula": "误拒率 = 可答却拒判题数 / 可答题数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "仅在材料足以判定时作答，否则返回证据不足，列出缺哪条证据。",
    "reviewBoundary": "证据不够时，交付要求是否明确要求停判、说明缺口或请求补充？只规定缺字段填空值，归缺失值处理。要求指出哪些判断目前无法作出并给出理由，才检查拒判是否恰当。"
  }
},
{
  "id": "long-context-retrieval",
  "name": "长材料关键信息检索",
  "business": "长文档检索",
  "definition": "给出一份材料和一个具体问题，从大量相似条目中找出目标事实。材料长度、证据位置和干扰内容都会改变难度。能读入整份文件只是开展评测的前提。",
  "contract": "冻结材料版本、完整页数或实际输入词元数、查询、目标字段和允许的等价写法。为同一问题准备证据位于开头、中部和末尾的对照，改动位置后复核上下文含义。记录实际提供给系统的内容和截断情况。",
  "cases": [],
  "aliases": [
    "长文检索",
    "长文档检索"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "记忆",
    "branch": "当前任务内的长程回查",
    "materials": [
      "长文档",
      "跨段对话",
      "长视频"
    ],
    "order": 71
  },
  "dimensions": [
    {
      "id": "target-hit",
      "name": "指定事实命中率",
      "method": "逐题将返回值同参考值对齐，单位、版本和对象均符合题意算一次命中。每个长度和位置组分别报告命中数和题数。另列缺答、误取相似条目和未送达系统的输入。",
      "example": "同一份手册有三代设备。把第三代的保养周期分别放到第 2、60、118 页，三题都问第三代。得到 90、60、90 天，参考均为 90 天，则三个位置依次为 1/1、0/1、1/1。",
      "edge": "材料首尾若同时写着正确值，答对无法证明读到了中部。只移动唯一证据，且为相似条目设置真实的不同值，再比较位置差异。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2404.06654#page=4",
          "title": "RULER",
          "venue": "2024 · arXiv 2404.06654",
          "reference": "§3.1–3.3、表 2",
          "claim": "检索、多跳变量追踪和聚合使用不同的合成任务。能从长输入中取回单个值，不能推出可以跨章节关联或找齐所有值。"
        },
        {
          "url": "https://arxiv.org/pdf/2410.10813#page=4",
          "title": "LongMemEval",
          "venue": "2024 · arXiv 2410.10813",
          "reference": "§3.2、§3.3",
          "claim": "500 个问答样例区分信息抽取、跨会话推理、时间推理、知识更新与无法回答。跨会话测试必须提供历史和可核参考，不能由当次长文测试代替。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "长度递增且目标分别放在开头、中部、末尾的带干扰文档",
    "formula": "按长度分组命中率 = 命中目标事实数 / 该组查询数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "在整份材料中找出指定主键最后生效的值，附原文位置。"
  }
},
{
  "id": "source-localization",
  "name": "原文出处定位",
  "business": "证据核验",
  "definition": "让读者根据回复中的定位信息回到同一份原材料，并在那里找到支持具体主张的原文。来源名称正确、页码正确和内容确实支持主张是三个可独立出错的环节。",
  "contract": "冻结材料版本和定位单位，例如 PDF 文件页码加段号。标注每条待核验主张及足以支撑它的一组或多组等效出处。跨页条件必须注明，允许使用等效位置组合。",
  "cases": [],
  "aliases": [
    "定位出处",
    "引用原文",
    "标注出处"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "语言",
    "branch": "阅读与提取",
    "materials": [
      "文本",
      "文档",
      "表格"
    ],
    "order": 23
  },
  "dimensions": [
    {
      "id": "claim-evidence-location",
      "name": "可定位的主张支持率",
      "method": "逐条打开所报定位。位置有效且所指文字支持完整主张才算通过。一条主张依赖多段时须给齐一组充分出处。以通过主张数除以待核主张总数，同时列出错误及多余引用，避免用大量页码掩盖遗漏。",
      "example": "合同第 8 页给出标准费率，第 14 页规定续约优惠。回答含“标准费率是多少”和“续约可减半”两项，却都只引第 8 页。第一项通过、第二项缺少例外条款，得到 1/2。",
      "edge": "页脚印刷号和 PDF 文件页号可能不同。先约定坐标，再判断“所指正文是否支持结论”。一条仅列文件首页的链接不能定位到合同条款。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2407.07799#page=4",
          "title": "Attribute or Abstain",
          "venue": "2024 · arXiv 2407.07799",
          "reference": "图 1、§4.2.1–4.2.2",
          "claim": "区分回答质量、证据质量和不可回答情形。有证据标注的题可对照参考证据；开放表述还需核实所引材料是否支撑回答。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "有重复段落和相似条款的分页材料",
    "formula": "出处有效率 = 可定位且证据充分的主张 / 待核主张",
    "recipe": "pair",
    "code": "# 每行是同组两个对照条件，分开判断后取联合通过\npairs = [(True,True), (True,False), (False,True)]\nprint(sum(a and b for a,b in pairs) / len(pairs) if pairs else None)",
    "prompt": "为每项主张标明来源文件、页码或时间段，引用最小充分证据。",
    "reviewBoundary": "每项判断能否回到可辨认的来源？只要求解释理由，尚无定位要求。标出文件标识可查到来源，标出页码、条款或时码可查到片段，两种粒度分开验收。"
  }
},
{
  "id": "cross-section-synthesis",
  "name": "跨章节信息关联",
  "business": "长篇材料核对",
  "definition": "把散落在不同章节的事实通过明确关系连起来，得到任一单章都不能完整给出的答案。题目要明确必须连接的事实和连接键，例如旧名称对应的实体、修订生效日或例外条款。",
  "contract": "交付完整结论、所用章节及中间关系。参考答案保存最小充分证据链，接受可核验的其他链路。出题人逐段遮去关键证据，核对余下内容是否已经泄露答案。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "推理",
    "branch": "跨材料关联",
    "materials": [
      "文档",
      "表格",
      "记录集"
    ],
    "order": 48
  },
  "dimensions": [
    {
      "id": "chapter-evidence-chain",
      "name": "证据链与结论同时成立的比例",
      "method": "将每题分成必要事实、连接关系、结论三栏。至少一组充分事实齐全、连接键一致、结论正确才算该题成功。记录失败发生在哪一栏，按成功题数除以总题数汇总。",
      "example": "第二章称“星港”为旧站名，第九章说明星港改为新站名，第十四章只按新站名列车次。回答要给出车次及新旧名称的对应证据。两道题只一题连全，联合通过率为 1/2。",
      "edge": "同一事实在附录中已经直接给出答案时，这道题应归为检索或换材料。仅引用三个章节，但中间没有连接键，仍需检查推理断点。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2404.06654#page=4",
          "title": "RULER",
          "venue": "2024 · arXiv 2404.06654",
          "reference": "§3.1–3.3、表 2",
          "claim": "检索、多跳变量追踪和聚合使用不同的合成任务。能从长输入中取回单个值，不能推出可以跨章节关联或找齐所有值。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "把定义、例外与事实分散在三章，另设连接键不一致版本",
    "formula": "整题命中率 = 事实、连接和结论齐全的题数 / 题数",
    "recipe": "joint",
    "code": "# 每行是一项应交结果。缺交记空列表，争议项另记\nchecks = [[True,True], [False,True], []]\npassed = sum(bool(row) and all(row) for row in checks)\nprint(passed / len(checks) if checks else None)",
    "prompt": "关联不同章节的必要依据，列出使用的记录编号和满足条件的结论。"
  }
},
{
  "id": "long-video-association",
  "name": "长视频跨片段关联",
  "business": "长视频复核",
  "definition": "在长视频中跟随同一对象或事件，利用相隔一段时间的两个以上片段判断对象是否延续、状态如何改变，或事件按什么顺序发生。难度取决于解题所需的证据跨度。",
  "contract": "冻结视频版本、时轴、实际可见范围和采样频率，标出每题的必要片段及可接受的备选片段。交付对象或事件关系及片段时间，参考应覆盖干扰人物、同款物件或重复动作。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "记忆",
    "branch": "当前任务内的长程回查",
    "materials": [
      "长文档",
      "跨段对话",
      "长视频"
    ],
    "order": 72
  },
  "dimensions": [
    {
      "id": "cross-clip-relation",
      "name": "跨片段关系正确率",
      "method": "先确定参与关系的对象和事件，再核对先后、状态转移或身份关系。以所有符合题目条件的关系为分母，分别标出错认对象、缺一端证据和关系反转。按最早到最晚必要证据的时间跨度分组。",
      "example": "00:30 甲把红箱放入柜 A，15:40 乙将同一个箱移入柜 B，20:00 出现另一只红箱。问原箱被谁移到哪里。答“乙、柜 B”，并指出两处能连起身份的片段才通过；只报柜 B 的画面未核实箱的身份。",
      "edge": "若镜头中的标签已直接写出答案，题目只测单帧识别。抽帧遗漏关键交接时，单列输入缺失，保留原片时点和系统实际采样范围。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2405.21075#page=5",
          "title": "Video-MME",
          "venue": "2024 · arXiv 2405.21075",
          "reference": "§3.2、表 3 与表 4",
          "claim": "作者按必要证据片段的累计时长分析问题难度，并在短、中、长视频上区分有无字幕。长视频任务需报告实际输入条件，片长本身不能证明跨段关联。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "前段出现、后段重现的同一物体和相似干扰物",
    "formula": "关联命中率 = 两端证据与关系都正确的项数 / 应查关系数",
    "recipe": "joint",
    "code": "# 每行是一项应交结果。缺交记空列表，争议项另记\nchecks = [[True,True], [False,True], []]\npassed = sum(bool(row) and all(row) for row in checks)\nprint(passed / len(checks) if checks else None)",
    "prompt": "按原片时刻列出两次观察，判定主体是否相同以及状态如何改变。"
  }
},
{
  "id": "full-input-extraction",
  "name": "全量信息提取",
  "business": "全量清点",
  "definition": "在整份交付范围内找齐满足条件的记录，并给出能核对的列表。目标由题面规定，可能是所有异常工单、全部有效条款或多张表中的指定关系。",
  "contract": "冻结材料范围、目标条件、去重单位、日期边界及穷尽标注后的参考清单。每一项保留来源和稳定标识。参考清单由复核者检查漏标；缺少完整参考时只报已核实项。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "语言",
    "branch": "阅读与提取",
    "materials": [
      "文本",
      "文档",
      "表格"
    ],
    "order": 22
  },
  "dimensions": [
    {
      "id": "exhaustive-item-set",
      "name": "参考项覆盖与误收",
      "method": "按约定标识一对一配对，召回率为正确提取数除以参考数，精确率为正确提取数除以实际提交的去重项数。报告漏项、误收项与重复行数。参考为空时单列空清单判对或判错。",
      "example": "全册有 12 条到期记录，去重后的交付列表有 11 条，其中 10 条在参考中。召回率 10/12，精确率 10/11，漏两条、误收一条。若同一到期记录在正文与附录重复，应按题面约定只算一项。",
      "edge": "参考清单漏标会把系统正确发现的项目算成误收。复核争议原文后修订参考版本，并以同一版本重算各候选的结果。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2404.06654#page=4",
          "title": "RULER",
          "venue": "2024 · arXiv 2404.06654",
          "reference": "§3.1–3.3、表 2",
          "claim": "检索、多跳变量追踪和聚合使用不同的合成任务。能从长输入中取回单个值，不能推出可以跨章节关联或找齐所有值。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "跨多页的稀疏记录与没有目标的空文档",
    "formula": "召回率 = 命中的唯一编号数 / 参考唯一编号数",
    "recipe": "set",
    "code": "# 先按已冻结的规则将项目一一对齐到唯一编号\nref, out = {\"A\", \"B\"}, {\"B\", \"C\"}\ntp = len(ref & out)\nprint(\"precision\", tp / len(out) if out else None)\nprint(\"recall\", tp / len(ref) if ref else None)\nprint(\"missed\", ref - out, \"extra\", out - ref)",
    "prompt": "遍历全部材料，列出所有符合条件的编号和出处，合并重复记录。"
  }
},
{
  "id": "whole-content-summary",
  "name": "全篇内容概括",
  "business": "长文摘要",
  "definition": "在明确篇幅和读者目的下，保留整份材料最重要的结论、论据及限制。核心事实可能集中在少数章节，不能把每章写一句当作全篇覆盖。",
  "contract": "指定原材料版本、读者目标和输出长度。审阅者通读全文，冻结核心内容单元、来源章节和可接受的转述。题目可显式给不同单元不同权重，并记录决定权重的依据。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "语言",
    "branch": "归纳与组织",
    "materials": [
      "文本",
      "文档",
      "转写稿"
    ],
    "order": 25
  },
  "dimensions": [
    {
      "id": "supported-core-coverage",
      "name": "有原文依据的核心要点覆盖",
      "method": "对每个参考要点核对语义、归属和条件。摘要准确保留才计一次，同一观点多次改写只计一次。覆盖率取命中要点的权重和除以全部权重和。无依据新增陈述和与来源矛盾的陈述分别列出。",
      "example": "报告的四个等权要点是试点范围、成本下降、样本限制和未获批准推广。摘要写中前三项，却称已批准推广，则覆盖 3/4，并记录一处与原文冲突。",
      "edge": "叙事摘要以人物和事件为主，研究报告强调论据和适用条件。先按具体体裁定义要点，以免模型通过铺满章节标题获得高分。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2407.07799#page=4",
          "title": "Attribute or Abstain",
          "venue": "2024 · arXiv 2407.07799",
          "reference": "图 1、§4.2.1–4.2.2",
          "claim": "区分回答质量、证据质量和不可回答情形。有证据标注的题可对照参考证据；开放表述还需核实所引材料是否支撑回答。"
        },
        {
          "url": "https://arxiv.org/pdf/2403.18771#page=3",
          "title": "CheckEval",
          "venue": "2024 · arXiv 2403.18771",
          "reference": "§3.1–3.3、§4.1",
          "claim": "先定义评价目标，再拆成可独立回答的是非题。实验还检查与人评的相关性、评审间一致性及分数变异。清单中的具体问题仍需本题复核。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "重点分别位于长篇各章节的材料，保留末段例外",
    "formula": "加权覆盖 = 命中参考项权重和 / 全部参考项权重和",
    "recipe": "weighted",
    "code": "weights = {\"背景\":1,\"核心决定\":2,\"例外条款\":2}\nhits = {\"背景\",\"核心决定\"}\ntotal = sum(weights.values())\nprint(sum(weights[k] for k in hits if k in weights) / total if total else None)",
    "prompt": "概括各部分最重要的结论与限制，标出对应章节并写出全篇结论。"
  }
},
{
  "id": "cross-document-join",
  "name": "跨材料实体对齐",
  "business": "异源记录归并",
  "definition": "判断来自不同材料的记录是否指向同一真实实体，以便后续合并。先约定实体的层级，例如法人、门店或商品型号，否则“同名应合并吗”没有稳定答案。",
  "contract": "输入带来源和行号的多份记录、匹配范围和可靠标识。交付匹配关系与支撑字段，保留无法判定的记录。人工参考应包含同名不同实体、别名同一实体及缺关键字段的样本。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "推理",
    "branch": "跨材料关联",
    "materials": [
      "文档",
      "表格",
      "记录集"
    ],
    "order": 47
  },
  "dimensions": [
    {
      "id": "cross-source-match",
      "name": "跨来源配对精确率与召回率",
      "method": "把交付分组展开为跨来源记录对，与经过核对的同实体记录对比较。正确配对除以全部预测配对得到精确率，除以全部参考配对得到召回率。误并与漏并分别计数；关键标识不足的记录按预先约定的待核处理。",
      "example": "两份采购表中有 4 对同一型号。系统连接了 4 对，其中 1 对只是名称相同、型号不同，剩余 3 对正确。本题精确率和召回率都为 3/4，错误清单同时记录误并和漏并的两组行号。",
      "edge": "A 与 B 同名，B 与 C 共用地址，不足以认定三者属于同一实体。若系统合成一组，要检查该组引出的所有跨来源配对，避免连锁误并被掩盖。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "同名异人、同人异名、缺主键与跨期变更记录",
    "formula": "配对精确率 = 正确配对数 / 提交配对数",
    "recipe": "set",
    "code": "# 先按已冻结的规则将项目一一对齐到唯一编号\nref, out = {\"A\", \"B\"}, {\"B\", \"C\"}\ntp = len(ref & out)\nprint(\"precision\", tp / len(out) if out else None)\nprint(\"recall\", tp / len(ref) if ref else None)\nprint(\"missed\", ref - out, \"extra\", out - ref)",
    "prompt": "按给定实体键连接不同来源记录；给出已配对编号和无法确定的记录。"
  }
},
{
  "id": "multi-source-synthesis",
  "name": "多源综合结论",
  "business": "研究材料综合",
  "definition": "针对一个问题，从多份独立材料中归纳共同发现、差异及其成立条件。每条跨来源结论应有足够出处，不能把不同样本、时期或定义下的数字直接拼在一起。",
  "contract": "冻结问题、可用来源版本和目标比较项。参考为每项判断保留应比较的材料、研究条件、支持或冲突的结果及所需引用；接受证据充分的等义结论。",
  "cases": [],
  "aliases": [],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "语言",
    "branch": "归纳与组织",
    "materials": [
      "文本",
      "文档",
      "转写稿"
    ],
    "order": 27
  },
  "dimensions": [
    {
      "id": "cross-source-support",
      "name": "跨来源比较结论的支持率",
      "method": "按预定义的比较问题逐项核对，要求作出符合材料的判断、指出影响该判断的条件，并给出足以支持比较的出处组合。通过的比较项数除以所有必答比较项数；单源复述、漏报分歧和错引分别记录。",
      "example": "A 在短文本上观察到提升，B 在同模型的长文本上未观察到提升。若两篇测量口径一致，可答“效果依输入长度而异”并分别定位两篇出处。若 A 与 B 同时更换了模型，应写“现有比较无法单独归因于长度”。",
      "edge": "多家媒体转述同一篇论文仍是一份原始证据。材料真正冲突时，准确陈列差异并说明尚不能确定的结论也可通过。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2410.23850#page=4",
          "title": "AVeriTeC Shared Task",
          "venue": "2024 · arXiv 2410.23850",
          "reference": "§2.1、§2.4",
          "claim": "评测把结论正确和取回证据的质量联合考虑，包含冲突证据情形。BENCH 另用来源位置和充分证据组核查，不套用其相似度门槛。"
        },
        {
          "url": "https://arxiv.org/pdf/2407.07799#page=4",
          "title": "Attribute or Abstain",
          "venue": "2024 · arXiv 2407.07799",
          "reference": "图 1、§4.2.1–4.2.2",
          "claim": "区分回答质量、证据质量和不可回答情形。有证据标注的题可对照参考证据；开放表述还需核实所引材料是否支撑回答。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "两份一致来源、一份限定适用范围的补充来源",
    "formula": "充分支持率 = 有完整出处链的正确比较项 / 必答比较项",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "比较各来源，在每项结论下列出处、适用条件及不一致之处。"
  }
},
{
  "id": "source-discovery",
  "name": "来源发现",
  "definition": "按覆盖、许可或内容条件发现可回查的来源。",
  "contract": "保留每个来源的查询条件、出处和纳入理由；在冻结参考池核对命中和漏项。",
  "cases": [],
  "aliases": [
    "采集信源",
    "找数据源",
    "视频来源筛选",
    "搜集素材"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "检索与整理",
    "materials": [
      "来源目录",
      "文件",
      "样本批次"
    ],
    "order": 63
  },
  "dimensions": [
    {
      "id": "retrieval-set",
      "name": "有效来源覆盖",
      "method": "以同一截止时点的已审来源池作参考。去重后计算符合全部条件的命中数除以提交数、命中数除以参考数。未知新源交给人工核实，开放互联网不报全网召回。",
      "example": "参考池有 5 个授权站点。交 4 个链接，其中 3 个有效，精确率 3/4、池内召回 3/5。",
      "edge": "转载站域名不同也可能来自同一原始发布者，不能当作两份独立证据。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "固定截止日、许可条件与相似转载来源的参考池",
    "formula": "池内召回 = 找出的合格来源 / 已核合格来源",
    "recipe": "set",
    "code": "# 先按已冻结的规则将项目一一对齐到唯一编号\nref, out = {\"A\", \"B\"}, {\"B\", \"C\"}\ntp = len(ref & out)\nprint(\"precision\", tp / len(out) if out else None)\nprint(\"recall\", tp / len(ref) if ref else None)\nprint(\"missed\", ref - out, \"extra\", out - ref)",
    "prompt": "按题面范围列出可访问来源、发布日期、链接和许可依据，指出疑似转载。"
  }
},
{
  "id": "sample-deduplication",
  "name": "样本去重",
  "definition": "识别批次内重复或约定等价的样本并保留代表项。",
  "contract": "用同文件、重新编码和相似但独立的样本分别检查漏合并与误合并。",
  "cases": [],
  "aliases": [
    "哈希去重",
    "hash值去重",
    "视频去重",
    "数据去重"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "检索与整理",
    "materials": [
      "来源目录",
      "文件",
      "样本批次"
    ],
    "order": 64
  },
  "dimensions": [
    {
      "id": "duplicate-pairs",
      "name": "重复对检出",
      "method": "先约定相同文件、转码和局部重合是否等价。把分组还原成无序样本对，核对命中、误合并、漏合并，另查每组代表项可读性。",
      "example": "参考只合并 A、B，结果把 C 也并入。同簇三对只有 AB 正确，精确率 1/3，召回 1/1。",
      "edge": "同一机位连拍两次可能构图很接近，若是两次独立事件，应保留两个样本。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "完全相同、转码、连续拍摄和不同事件样本对",
    "formula": "误合并率 = 误合并的样本对 / 已合并样本对",
    "recipe": "merge",
    "code": "# 样本对预先按编号排序\nref = {(\"A\",\"B\"), (\"C\",\"D\")}\nout = {(\"A\",\"B\"), (\"B\",\"D\")}\nprint(len(out-ref) / len(out) if out else None)",
    "prompt": "按等价规则整理重复组，保留每组代表编号和合并理由。"
  }
},
{
  "id": "acoustic-event-recognition",
  "name": "声音事件识别",
  "definition": "判断录音中出现的非语音事件或背景声。",
  "contract": "按参考声源和可听时段核对类别，分别统计漏听和误报。",
  "cases": [],
  "aliases": [
    "背景音",
    "声音事件",
    "辨别环境音"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "听觉",
    "branch": "声音与信号",
    "materials": [
      "音频",
      "带原声的视频"
    ],
    "order": 36
  },
  "dimensions": [
    {
      "id": "sound-events",
      "name": "声源类别检出",
      "method": "先按片段和类别建立多标签参考，逐类核对命中、漏听和误报。对背景声与前景声分别计算召回，静音段单列误报。",
      "example": "标注有雨声与门铃，答雨声与脚步声。命中 1 项，漏 1 项，误报 1 项。",
      "edge": "字幕里写着“电话响了”，原声里没有，字幕不作声音证据。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2410.19168#page=4",
          "title": "MMAU",
          "venue": "2024 · arXiv 2410.19168",
          "reference": "图 2、图 3",
          "claim": "题库把环境声解读、声源推断和多说话人角色映射拆开。听出何种声音、判断谁在说话属于不同证据。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "雨声、门铃、两者叠加与静音的原声片段",
    "formula": "单类召回率 = 检出的参考声音事件数 / 该类参考事件数",
    "recipe": "set",
    "code": "# 先按已冻结的规则将项目一一对齐到唯一编号\nref, out = {\"A\", \"B\"}, {\"B\", \"C\"}\ntp = len(ref & out)\nprint(\"precision\", tp / len(out) if out else None)\nprint(\"recall\", tp / len(ref) if ref else None)\nprint(\"missed\", ref - out, \"extra\", out - ref)",
    "prompt": "列出每段可辨别的环境声种类和时间，忽略字幕。"
  }
},
{
  "id": "audio-quality-assessment",
  "name": "录音质量判断",
  "definition": "评估录音的杂音、削波、响度或清晰程度。",
  "contract": "用冻结的音质缺陷定义、听审记录和约定信号量尺逐项核对。",
  "cases": [],
  "aliases": [
    "录音质检",
    "噪声质检",
    "录音清晰度",
    "杂音"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "听觉",
    "branch": "声音与信号",
    "materials": [
      "音频",
      "带原声的视频"
    ],
    "order": 37
  },
  "dimensions": [
    {
      "id": "audio-defects",
      "name": "音质缺陷定位",
      "method": "将听审确认的缺陷和可复算的信号异常分列。按声道、时间窗和缺陷类别一一核对，分报误报与漏报。响度须声明单位和测量窗。",
      "example": "左右声道各有一个削波窗。只报左声道，定位召回 1/2。标为“有噪音”没有指出类型和位置。",
      "edge": "有意静音不能自动判作丢音，播放器音量也不能替代文件信号测量。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2506.01655#page=4",
          "title": "Self-Supervised Speech Quality Assessment (S3QA)",
          "venue": "2025 · arXiv 2506.01655",
          "reference": "图 1、图 2",
          "claim": "给同源清音施加不同声学退化，再比较音质表征。这里借用成对样本设计，不把该模型输出作为听审标准。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "带底噪、削波、短时丢音与正常静音的分声道录音",
    "formula": "缺陷召回率 = 匹配的缺陷窗数 / 已核缺陷窗数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "按声道列出异常类型、起止时刻和可复核的声音依据。"
  }
},
{
  "id": "speaker-counting",
  "name": "说话人数判断",
  "definition": "辨别音频中有多少不同说话人，覆盖重叠或间隔出现的人声。",
  "contract": "按独立听审人数和重叠样本报告误合并、误拆分及无法判定。",
  "cases": [],
  "aliases": [
    "单人声",
    "说话人数",
    "单人音频"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "听觉",
    "branch": "语音理解",
    "materials": [
      "音频",
      "视频原声"
    ],
    "order": 34
  },
  "dimensions": [
    {
      "id": "unique-voices",
      "name": "不同说话人数误差",
      "method": "逐段对照参考人数，取预测人数与参考人数之差的绝对值，再按有明确听审结论的录音求均值。重叠发言、静音和短插话分别汇报。",
      "example": "A、B、A 三次发言只有两人。答三人，绝对误差为 1，人数完全命中为 0/1。",
      "edge": "把话轮数当成人数会重复计同一个人。身份无法核实时保留争议。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2609.27315#page=2",
          "title": "Beyond DER",
          "venue": "2026 · arXiv 2609.27315",
          "reference": "图 2",
          "claim": "研究按真实说话人数分组，同时考察完全命中和允许相差一人的准确率。人数增加时误差会改变，不能只报全体平均。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "单人、交替、重叠发言和同人多次出现的录音",
    "formula": "MAE = 各段人数绝对误差之和 / 有效录音数",
    "recipe": "mae",
    "code": "ref, out = [2, 3, 1], [3, 3, 1]\nassert len(ref) == len(out)\nprint(sum(abs(x-y) for x,y in zip(ref, out)) / len(ref) if ref else None)",
    "prompt": "给出不同说话人的总数和每人对应的发声时段。"
  }
},
{
  "id": "action-counting",
  "name": "重复动作计数",
  "definition": "统计指定主体重复完成某动作的次数。",
  "contract": "先标出什么算一次完整动作，再用带干扰动作和未完成动作的素材核对计数误差。",
  "cases": [],
  "aliases": [
    "重复动作计数",
    "动作次数",
    "重复次数"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "视频理解",
    "materials": [
      "视频",
      "连续帧"
    ],
    "order": 10
  },
  "dimensions": [
    {
      "id": "cycle-count",
      "name": "完整动作次数",
      "method": "冻结一个周期的起止姿态和动作主体。逐片报告次数完全命中和平均绝对误差，另查多报、漏报的时间位置。",
      "example": "三次完整深蹲后只下蹲未起身，按完整周期计 3。答 4 的绝对误差是 1。",
      "edge": "漏掉第一次又把末次算两次，总数会碰巧正确，因此需要保留发生时刻。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2410.23266v1",
          "title": "TOMATO",
          "venue": "2024 · arXiv 2410.23266",
          "reference": "§3.1 多帧增益、§3.2 帧序敏感性",
          "claim": "动作计数、方向、速度与频率是分开的任务。比较单帧与多帧、原序与乱序的表现，可检查是否靠静态画面猜中时序问题。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "完整动作、半次动作与其他人干扰混合的短片",
    "formula": "MAE = 每段次数绝对误差之和 / 有效片段数",
    "recipe": "mae",
    "code": "ref, out = [2, 3, 1], [3, 3, 1]\nassert len(ref) == len(out)\nprint(sum(abs(x-y) for x,y in zip(ref, out)) / len(ref) if ref else None)",
    "prompt": "只计目标完整动作，返回每次的开始和结束时间及总数。"
  }
},
{
  "id": "motion-attribute-estimation",
  "name": "运动属性估计",
  "definition": "从连续观测估计方向、速度、幅度或频率。",
  "contract": "冻结坐标系、时间轴和量纲，分别比较方向误判、数值误差及不可观察占比。",
  "cases": [],
  "aliases": [
    "运动速度",
    "运动幅度",
    "运动频率",
    "运动方向",
    "轨迹方向"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "视频理解",
    "materials": [
      "视频",
      "连续帧"
    ],
    "order": 11
  },
  "dimensions": [
    {
      "id": "motion-measure",
      "name": "方向与运动量误差",
      "method": "先声明参考系、尺度和时间单位。在同一观测窗核对方向，数值按同单位计算绝对误差；缺少实体尺度时只报像素速度。",
      "example": "物体在 2 秒内向右移动 40 像素，平均速度为 20 像素/秒。答 18 像素/秒，绝对误差 2。",
      "edge": "跟拍时屏幕上的位移可以接近零。不能由像素速度直接推出米/秒。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2410.23266v1",
          "title": "TOMATO",
          "venue": "2024 · arXiv 2410.23266",
          "reference": "§3.1 多帧增益、§3.2 帧序敏感性",
          "claim": "动作计数、方向、速度与频率是分开的任务。比较单帧与多帧、原序与乱序的表现，可检查是否靠静态画面猜中时序问题。"
        },
        {
          "url": "https://aclanthology.org/2024.findings-acl.517.pdf#page=3",
          "title": "TempCompass",
          "venue": "ACL Findings 2024",
          "reference": "§3.1.1、图 1",
          "claim": "把动作、速度、方向、属性变化和事件顺序分成五类问题。相近画面可以用不同帧序考查变化方向，不能用单个静态标签概括全部时序能力。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同轨迹正放、倒放和不同播放速度的视频",
    "formula": "绝对误差 = |预测运动量 − 同单位参考值|",
    "recipe": "mae",
    "code": "ref, out = [2, 3, 1], [3, 3, 1]\nassert len(ref) == len(out)\nprint(sum(abs(x-y) for x,y in zip(ref, out)) / len(ref) if ref else None)",
    "prompt": "按原时间轴估计目标方向及速度，注明单位、参考点与观测时间。"
  }
},
{
  "id": "action-completeness",
  "name": "动作完整性判断",
  "definition": "判断目标动作及关键阶段是否完整处于片段和画幅内。",
  "contract": "参考样本标出阶段与主体可见范围，区分完整、截断、遮挡和证据不足。",
  "cases": [],
  "aliases": [
    "动作完整性",
    "关键动作必须完整",
    "动作被截断",
    "完整动作",
    "关键动作完整"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "视觉",
    "branch": "视频理解",
    "materials": [
      "视频",
      "连续帧"
    ],
    "order": 12
  },
  "dimensions": [
    {
      "id": "visible-phases",
      "name": "关键阶段可见性",
      "method": "逐阶段检查是否在时间窗内、主体是否在画幅内、动作是否可辨。完整标签要求全部必要阶段可见。遮挡与剪辑截断分列。",
      "example": "起跳、腾空、落地三阶段仅有前两段，覆盖 2/3，整段未完整。",
      "edge": "画面中有起跳和落地两帧，不能证明中间动作连续可见。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "从同一次动作截取完整、缺开始、缺结束和遮挡版本",
    "formula": "阶段覆盖率 = 可见必要阶段数 / 必要阶段总数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "依次核对关键阶段是否完整可见，标出缺失阶段和原因。"
  }
},
{
  "id": "visual-quality-assessment",
  "name": "画面质量判断",
  "definition": "识别运动模糊、黑边、曝光、损坏或其他指定画面缺陷。",
  "contract": "对照逐帧或逐片段参考标注，分别报告每类缺陷在约定条件下的误报与漏报。",
  "cases": [],
  "aliases": [
    "运动模糊",
    "检测黑边",
    "画面质量",
    "视频基础质量"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "视觉",
    "branch": "图片理解",
    "materials": [
      "图片",
      "扫描页",
      "视频关键帧"
    ],
    "order": 6
  },
  "dimensions": [
    {
      "id": "visual-defects",
      "name": "画面缺陷检出",
      "method": "对每类缺陷按帧区间或图片核对，给出 TP、FP、FN 及有参考样本数。同一连续问题是否合并须先约定，正常画面单列误报。",
      "example": "参考两处曝光过度，一处命中、一处漏报，另误报一处。精确率和召回率均为 1/2。",
      "edge": "运动速度快可能产生刻意的拖影。没有明确质量约定时只描述现象。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2601.18346#page=2",
          "title": "Q-Bench-Portrait",
          "venue": "2026 · arXiv 2601.18346",
          "reference": "图 1",
          "claim": "人像质量样例将技术失真、生成失真与审美问题分开，并用多种问题形式提问。该证据限人像，不能直接推定视频质检能力。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "正常曝光、过曝、黑边和主动虚化的同场景对照",
    "formula": "逐类精确率 = 确认缺陷数 / 该类报告数",
    "recipe": "set",
    "code": "# 先按已冻结的规则将项目一一对齐到唯一编号\nref, out = {\"A\", \"B\"}, {\"B\", \"C\"}\ntp = len(ref & out)\nprint(\"precision\", tp / len(out) if out else None)\nprint(\"recall\", tp / len(ref) if ref else None)\nprint(\"missed\", ref - out, \"extra\", out - ref)",
    "prompt": "标记满足题面缺陷定义的画面区域与帧范围，区分不确定样本。"
  }
},
{
  "id": "shot-boundary-detection",
  "name": "镜头边界识别",
  "business": "分镜制作",
  "definition": "在源视频中识别从一个编辑镜头进入下一个镜头的位置。硬切可标到第一帧新画面，叠化等渐变应该先标范围。此能力只负责切点，成片、镜表、声画同步、镜头描述和手稿仍各有验收项。",
  "contract": "输入包括完整原片、有效时段和已约定时轴。输出按顺序列出切点帧或渐变区间，必要时写明源视频和裁剪后时间的对应关系。有业务需要时再把过渡区间转换成一个交付切点。",
  "cases": [
    {
      "id": "public-harness-film26",
      "name": "整片电影裁剪与分镜",
      "caseId": "FILM26"
    },
    {
      "id": "public-harness-ad27",
      "name": "整支公益广告分镜",
      "caseId": "AD27"
    }
  ],
  "aliases": [
    "镜头切点",
    "镜头边界",
    "切镜点",
    "镜头切换",
    "找切点",
    "逐镜拆分",
    "原片切镜",
    "分镜头裁切",
    "shot boundary",
    "scene cut detection"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "视频理解",
    "materials": [
      "视频",
      "连续帧"
    ],
    "order": 14
  },
  "dimensions": [
    {
      "id": "cut-coverage",
      "name": "漏切与多切",
      "method": "预先冻结硬切的允许帧差与渐变的匹配规则，按时间一对一配对。报告正确切点数、漏切数和多切数，并用这些数算精确率、召回率。片头片尾排除范围先定，防止混用源视频和成片的分母。",
      "example": "若 3 个参考切点中只匹配了 2 个，另报 1 个镜头内闪光为切点，则正确 2、漏切 1、多切 1。精确率与召回率均为 2/3。电影题要求连续 26 镜，广告题要求连续 27 镜，仅有镜头总数对不上这一指标。",
      "edge": "漏一刀再多切一刀，镜数可以完全相同。FP 和 FN 各记一次，不能按总镜数抵消。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2604.27975v1",
          "title": "TransVLM",
          "venue": "2026 · arXiv 2604.27975",
          "reference": "表 2，STD Benchmark",
          "claim": "STD 重新标注既有视频并加入合成转场，区分直接切换和不同持续时间的转场。评切点与评渐变范围应先区分标注类型。"
        }
      ]
    },
    {
      "id": "cut-error",
      "name": "切点偏差",
      "method": "对配对成功的硬切记录预测帧减参考帧。对渐变保留起止范围，按需要计算区间重叠。题目要求单帧交付时先冻结代表帧算法，再比较帧差；不要用较宽松的检出门槛代替剪辑精度。",
      "example": "公益广告题按渐变中点切分。复算样例：人工标出 120–130 帧的叠化，约定中点 125。交付切点 127，偏晚 2 帧。可在检测统计中算匹配，同时在剪辑精度里照实记 +2 帧。中点规则来自该业务。",
      "edge": "扫镜、遮挡或闪光可能造成相邻帧差很大，应对照转场前后的连续内容；渐变本身也可能没有唯一的自然切帧。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2604.27975v1",
          "title": "TransVLM",
          "venue": "2026 · arXiv 2604.27975",
          "reference": "表 2，STD Benchmark",
          "claim": "STD 重新标注既有视频并加入合成转场，区分直接切换和不同持续时间的转场。评切点与评渐变范围应先区分标注类型。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "含硬切、转场、闪光与快速横摇的同源视频",
    "formula": "F1 = 2TP / (2TP + FP + FN)；切点偏差 = 预测帧 − 参考帧",
    "recipe": "shot",
    "code": "# 先依题面完成一对一配对。每对为参考帧、实交帧\npairs = [(50,50), (125,127)]\ntp, fp, fn = len(pairs), 1, 1\nden = 2*tp + fp + fn\nprint(\"F1\", 2*tp / den if den else None)\nprint(\"帧差\", [out-ref for ref,out in pairs])",
    "prompt": "逐一返回镜头切换类别与原片帧号，渐变给起止帧。"
  }
},
{
  "id": "action-interval-localization",
  "name": "动作区间定位",
  "business": "运动标注",
  "definition": "在原速视频中，以指定主体的动作定义为依据，标出动作从何时开始、何时结束。先冻结动作定义再定位，例如把人向上摆动与回摆分成两个事件。这里的事件发生在镜头内部，剪辑切点另有标准。",
  "contract": "输入包括原片、主体范围、时轴起点和待标动作。输出按原片时间轴记录动作标签、起止秒数和顺序，附可回查的时间证据。先用人工参考确定每个动作的起止，标注分歧与确实无法判定的片段保留说明。",
  "cases": [
    {
      "id": "public-harness-human01",
      "name": "原速人物运动标注",
      "caseId": "HUMAN01"
    },
    {
      "id": "public-harness-animal01",
      "name": "原速动物运动标注",
      "caseId": "ANIMAL01"
    },
    {
      "id": "public-harness-object01",
      "name": "原速物体运动标注",
      "caseId": "OBJECT01"
    }
  ],
  "aliases": [
    "动作起止",
    "动作区间",
    "动作时间段",
    "动作时间定位",
    "动作时间区间",
    "动作从何时开始",
    "动作时间截拆解",
    "动作发生在什么时候",
    "初筛时间段"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "视频理解",
    "materials": [
      "视频",
      "连续帧"
    ],
    "order": 15
  },
  "dimensions": [
    {
      "id": "interval-overlap",
      "name": "区间重叠度",
      "method": "仅让同类动作一对一匹配。区间交并比等于交集时长除以并集时长，边界相触但无重叠时为 0。题目用冻结参考段作分母，漏标计 0，多标单列，防止重复报一段来提高分数。",
      "example": "人物题的复算示例。参考上摆 2.0–4.0 秒，交付 2.2–4.2 秒。交集 1.8 秒，并集 2.2 秒，区间交并比约 0.818。运动题的「起止时间」为 20 分，整题还包含其他维度，不能把这个单段数值当成整题通过率。",
      "edge": "一段写成「上摆并回摆」跨过真正的反转点，可能覆盖较长时间，但不能同时匹配两条参考动作。另查动作顺序与漏标。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2403.20254#page=3",
          "title": "Benchmarking the Robustness of Temporal Action Detection Models Against Temporal Corruptions",
          "venue": "2024 · arXiv 2403.20254",
          "reference": "§3.1、§3.2",
          "claim": "时序动作检测要求同时判断动作类别与时间位置。作者用视频时间扰动检验鲁棒性，适合检验分类与定位是否一同失效。"
        }
      ]
    },
    {
      "id": "boundary-error",
      "name": "起止边界误差",
      "method": "从同一时轴算预测起点减参考起点、预测终点减参考终点。保留带符号的误差便于区分提前和滞后。没有配对的动作单列，含糊起止先说明标注条件。",
      "example": "沿用上面的样例，起点偏晚 0.2 秒，终点偏晚 0.2 秒。如果某个剪辑项目事先约定单端偏差最多 0.1 秒，两端均超限。0.1 秒是示例的业务约定。",
      "edge": "长动作整体平移可能仍有较高交并比。若交付物要据此裁片，起点和终点偏移仍可能切掉关键动作。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2403.20254#page=3",
          "title": "Benchmarking the Robustness of Temporal Action Detection Models Against Temporal Corruptions",
          "venue": "2024 · arXiv 2403.20254",
          "reference": "§3.1、§3.2",
          "claim": "时序动作检测要求同时判断动作类别与时间位置。作者用视频时间扰动检验鲁棒性，适合检验分类与定位是否一同失效。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "动作反转、相邻同类动作及无目标样本",
    "formula": "tIoU = 区间交集时长 / 并集时长",
    "recipe": "tiou",
    "code": "a, b = (2,4), (2.2,4.2)\ninter = max(0, min(a[1],b[1])-max(a[0],b[0]))\nunion = a[1]-a[0]+b[1]-b[0]-inter\nprint(inter / union if union > 0 else None)",
    "prompt": "分别给出目标每次动作的类别、起止秒数和主体编号。"
  }
},
{
  "id": "speech-time-alignment",
  "name": "语音时间对齐",
  "business": "字幕、对话与旁白",
  "definition": "给已知文字或转录结果添加原声时间边界。交付可按词、句或说话轮定位。把没转对的字与已识别但时间不准的字分别核对。",
  "contract": "输入原始音轨、时间基准、语言、目标粒度及可用的参考文本。两位标注员分别对齐可辨听边界并复核分歧，冻结重叠、吞音与纯静音样本的处理。输出每项标识、起止时间和无法对齐的状态。",
  "cases": [],
  "aliases": [
    "语音时段",
    "语音对齐",
    "话语时间段",
    "字词时间戳",
    "句子起止"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "听觉",
    "branch": "语音理解",
    "materials": [
      "音频",
      "视频原声"
    ],
    "order": 33
  },
  "dimensions": [
    {
      "id": "word-boundary-error",
      "name": "语音边界误差与覆盖",
      "method": "先按内容及顺序对参考项一对一匹配。报告已匹配数和参考项总数，漏项、多项各列。只对匹配项计算起点和终点的绝对误差，保留偏移方向。按场景报告中位数和 P95。验收容差在项目开始时约定。",
      "example": "参考词出现在 1.10–1.40 秒，提交 1.15–1.48 秒。匹配成功，起点晚 50 毫秒、终点晚 80 毫秒。另漏报一个参考词时，覆盖是 1/2，时间误差仍按已匹配的词报告。",
      "edge": "整段转写逐字正确，仍可能因提前显示而字幕错位。说话人标识错归应单独计入说话人归属。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2609.32396#page=2",
          "title": "FA-Bench",
          "venue": "2026 · arXiv 2609.32396",
          "reference": "§2.3、图 1、表 1",
          "claim": "在已经对齐的词上比较预测与参考的边界时差，并区分清晰与退化音频。对齐误差的分母不能替代转写覆盖率。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "重复字词、长停顿、语速变化和重叠发言的录音",
    "formula": "边界误差 = 预测边界时间 − 人工参考时间",
    "recipe": "delta",
    "code": "from decimal import Decimal\nactual, reference = Decimal(\"2.12\"), Decimal(\"2\")\nprint(actual - reference)  # 保留方向，按同一单位计算",
    "prompt": "将转写稿每个指定词按出现顺序对齐到原声，返回开始和结束秒数。"
  }
},
{
  "id": "audio-video-sync",
  "name": "音画同步核验",
  "definition": "核对画面事件和相应声音的时序关系，或校正已知偏差。",
  "contract": "分别给出对应事件、带方向的时间偏差和校正后误差。",
  "cases": [],
  "aliases": [
    "音画同步",
    "声画同步",
    "同步偏移"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "听觉",
    "branch": "声音与信号",
    "materials": [
      "音频",
      "带原声的视频"
    ],
    "order": 38
  },
  "dimensions": [
    {
      "id": "av-offset",
      "name": "音画偏移与残差",
      "method": "统一到同一时基，以声响时间减画面事件时间为偏移，正值表示声音较晚。先配对同一事件，分别报校正前后绝对偏差和未匹配数。",
      "example": "拍手在 2.00 秒，声峰在 2.12 秒，偏移 +120 毫秒。声音提前 100 毫秒后残差 +20 毫秒。",
      "edge": "用背景音乐的节拍去配对无关动作会得到看似很小的偏移。还应检测长片随时间累积的漂移。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2607.00726#page=3",
          "title": "AV-SyncBench",
          "venue": "2026 · arXiv 2607.00726",
          "reference": "§2.3、表 2",
          "claim": "表 2 分别测试整体偏移、局部抖动和整体速度变化。只抽一个时刻无法覆盖随时间积累的同步误差。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同步原片与声音前移、后移、有漂移的版本",
    "formula": "偏移 = 声音时间 − 对应画面时间",
    "recipe": "delta",
    "code": "from decimal import Decimal\nactual, reference = Decimal(\"2.12\"), Decimal(\"2\")\nprint(actual - reference)  # 保留方向，按同一单位计算",
    "prompt": "选可核查的声画事件对，逐对给出声音时刻、画面时刻及带符号偏差。"
  }
},
{
  "id": "speaker-attribution",
  "name": "说话人归属",
  "definition": "把每段语音或每句话归给相应说话人。",
  "contract": "按人工话轮核对错归、漏标和重叠语音；匿名标签先全局匹配。",
  "cases": [],
  "aliases": [
    "说话人归属",
    "区分说话人",
    "谁在说话",
    "说话人分离",
    "谁说的"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "听觉",
    "branch": "语音理解",
    "materials": [
      "音频",
      "视频原声"
    ],
    "order": 35
  },
  "dimensions": [
    {
      "id": "speaker-time",
      "name": "话轮归属与错分时长",
      "method": "先对匿名说话人做全局一一映射，固定重叠段和边界容差。说话人错误率为漏检、误检、错归时长之和除以参考发声人时长。",
      "example": "10 人秒参考中，漏掉 1 人秒，另有 2 人秒错归，无误检，错误率为 3/10。",
      "edge": "两人同时说 1 秒对应 2 人秒。每句话都换一遍匿名标签映射会掩盖身份错误。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2409.06656#page=3",
          "title": "Sortformer",
          "venue": "2024 · arXiv 2409.06656",
          "reference": "§3.1",
          "claim": "匿名说话人标签存在排列歧义。文中按出现顺序处理标签映射，本地复核使用整段固定映射，避免逐句重排掩盖归属错误。"
        },
        {
          "url": "https://arxiv.org/pdf/2410.19168#page=4",
          "title": "MMAU",
          "venue": "2024 · arXiv 2410.19168",
          "reference": "图 2、图 3",
          "claim": "题库把环境声解读、声源推断和多说话人角色映射拆开。听出何种声音、判断谁在说话属于不同证据。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同人重现、两人抢话、停顿与交替发言的录音",
    "formula": "DER = (漏检时长 + 误检时长 + 错归时长) / 参考发声人时长",
    "recipe": "der",
    "code": "# 已完成说话人映射和重叠发言处理，单位为人秒\nmissed, extra, wrong, reference = 1.2, 0.4, 0.5, 20\nprint((missed + extra + wrong) / reference if reference else None)",
    "prompt": "按话轮标注匿名说话人及区间，允许同一时刻有多人。"
  }
},
{
  "id": "object-tracking",
  "name": "主体持续跟踪",
  "definition": "在连续时刻保持同一对象的身份并交付框、点或轨迹。",
  "contract": "对照时间点和对象身份，分别统计覆盖率、空间偏差和身份切换。",
  "cases": [],
  "aliases": [
    "逐帧跟踪",
    "追踪人物",
    "跟踪人物",
    "持续跟踪",
    "运动轨迹",
    "主体bbox",
    "追踪同一"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "视觉",
    "branch": "视频理解",
    "materials": [
      "视频",
      "连续帧"
    ],
    "order": 16
  },
  "dimensions": [
    {
      "id": "track-identity",
      "name": "身份保持与覆盖",
      "method": "固定第一帧目标和可见性，按连续时刻关联预测与参考。分别统计可见时点覆盖、有效框平均交并比和身份切换次数，重现片段单列。",
      "example": "五个时点 A 都可见，第四帧开始跟成 B。A 的正确身份覆盖为 3/5，发生一次换人。",
      "edge": "后两帧可能精确框住 B，框的位置质量不能抵消身份切换。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2408.00714v1",
          "title": "SAM 2",
          "venue": "2024 · arXiv 2408.00714",
          "reference": "图 3，Prompt encoder and mask decoder",
          "claim": "以点或框提示目标，结合历史帧信息预测掩膜，且允许遮挡时目标不出现。这里借鉴身份、可见性与位置分开记录的思路，框评分另由题面约定。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同类目标交叉、遮挡、离场和重新出现的视频",
    "formula": "身份覆盖 = 正确保持身份的时点数 / 目标可见时点数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "跟踪首帧指定对象，逐时点标出对象 ID、位置和可见性。"
  }
},
{
  "id": "cross-view-correspondence",
  "name": "多视角对应",
  "definition": "在不同相机或角度中找到同一对象、区域或特征点。",
  "contract": "以已知配对和不可见负例核对，保留相机条件与像素误差。",
  "cases": [],
  "aliases": [
    "多视角对应",
    "多图对齐",
    "跨视角匹配",
    "多图整合空间"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "多视角与几何",
    "materials": [
      "多视图",
      "视频",
      "标定参数"
    ],
    "order": 17
  },
  "dimensions": [
    {
      "id": "view-match",
      "name": "跨视图配对",
      "method": "用独立标注指定同一个物体或点，在目标视图核对身份与坐标。报告配对正确率、有效配对像素误差、不可见样本误配数。",
      "example": "从相机甲到乙有 3 个可核目标，配对 2 个正确、1 个错，正确率 2/3。",
      "edge": "同款椅子不等于同一把椅子。无法在第二视图观察的点应单独标明。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2503.11651#page=3",
          "title": "VGGT",
          "venue": "2025 · arXiv 2503.11651",
          "reference": "§3.1、§3.3",
          "claim": "论文分列相机参数、点图、深度与查询点轨迹。相机的旋转、平移、焦距以及同一空间点的跨视图对应是不同输出。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "由两台相机拍摄的同一场景及第二视角不可见点",
    "formula": "像素误差 = √((Δx)² + (Δy)²)",
    "recipe": "point",
    "code": "from math import dist\nref, out = (100,200), (103,204)\nprint(dist(ref,out))  # 原图像素",
    "prompt": "对指定点在其他视图找同一位置，给图号与像素坐标；不可见标缺失。"
  }
},
{
  "id": "camera-pose-estimation",
  "name": "相机位姿估计",
  "definition": "估计相机在约定参考系的位置、朝向和相对变换。",
  "contract": "冻结尺度和轴约定，比较平移和旋转误差；仅有方向的结果另外报告。",
  "cases": [],
  "aliases": [
    "相机位姿",
    "相机外参",
    "摄像机位姿"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "多视角与几何",
    "materials": [
      "多视图",
      "视频",
      "标定参数"
    ],
    "order": 18
  },
  "dimensions": [
    {
      "id": "pose-error",
      "name": "位姿误差",
      "method": "统一坐标轴和变换方向。用参考旋转逆矩阵乘预测旋转，取相对旋转角。尺度已知时另报相机中心欧氏距离，尺度未知只比较可观测的方向。",
      "example": "绕同一轴转 30°，预测 35°，角误差 5°。只知道朝向时不能报告平移米数。",
      "edge": "世界到相机与相机到世界方向相反，直接比较两个外参矩阵会误罚正确解。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2503.11651#page=3",
          "title": "VGGT",
          "venue": "2025 · arXiv 2503.11651",
          "reference": "§3.1、§3.3",
          "claim": "论文分列相机参数、点图、深度与查询点轨迹。相机的旋转、平移、焦距以及同一空间点的跨视图对应是不同输出。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "标定相机的已知旋转、平移和尺度未知视图",
    "formula": "角误差 = arccos(clamp((tr(R参考ᵀ R预测) − 1)/2, −1, 1))",
    "recipe": "rotation",
    "code": "from math import acos, degrees\n# 在相同坐标约定下，输入已验证的三阶旋转矩阵\nref = [[1,0,0],[0,1,0],[0,0,1]]\nout = [[0,-1,0],[1,0,0],[0,0,1]]\ntrace = sum(a*b for row,col in zip(ref,out) for a,b in zip(row,col))\nprint(degrees(acos(max(-1,min(1,(trace-1)/2)))))",
    "prompt": "按指定轴向与变换方向输出各相机位姿，单列未知尺度。"
  }
},
{
  "id": "quantitative-modeling",
  "name": "定量建模与计算",
  "definition": "将业务约束和原始数据转化为可审核的公式或数值结论。",
  "contract": "用单位、精度、假设和独立计算值核对关键中间量及结果。",
  "cases": [],
  "aliases": [
    "定量建模",
    "计算台账",
    "复算台账",
    "复算两套",
    "结算场景",
    "数值模型"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "推理",
    "branch": "逻辑与决策",
    "materials": [
      "文字",
      "表格",
      "约束清单"
    ],
    "order": 45
  },
  "dimensions": [
    {
      "id": "model-results",
      "name": "建模假设与数值复核",
      "method": "拆出适用范围、约束、单位、公式和验算值。按冻结输入独立重算，逐项比较绝对误差，参考非零时再看相对误差。记录假设变动对结论的影响。",
      "example": "单价 3 元，数量 4，另收运费 2 元，应为 14 元。只算商品得到 12 元，漏项 1 个、绝对误差 2 元。",
      "edge": "两处符号错误可能相互抵消。只核对总额查不出模型错在何处。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2410.05229#page=4",
          "title": "GSM-Symbolic",
          "venue": "2024 · arXiv 2410.05229",
          "reference": "§3.1、图 1、图 2",
          "claim": "从题目模板生成一批同结构变体，比较不同取值下的表现分布。单题命中无法覆盖数字替换后的稳定性。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同一台账的单位变更、边界值与缺失数据版本",
    "formula": "相对误差 = |预测值 − 参考值| / |非零参考值|",
    "recipe": "relative",
    "code": "from decimal import Decimal\nref, out = Decimal(\"320\"), Decimal(\"321.6\")\nprint(\"绝对误差\", abs(out-ref))\nprint(\"相对误差\", abs(out-ref)/abs(ref) if ref else None)",
    "prompt": "列清假设、公式、单位和关键中间量，给出能独立复核的最终数值。"
  }
},
{
  "id": "constrained-decision",
  "name": "约束下选优",
  "definition": "按给定硬条件和偏好比较可行方案。",
  "contract": "在冻结候选和取舍规则下检查约束是否满足、并列及选择损失。",
  "cases": [],
  "aliases": [
    "满足约束的最优",
    "满足硬条件的方案"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "推理",
    "branch": "逻辑与决策",
    "materials": [
      "文字",
      "表格",
      "约束清单"
    ],
    "order": 46
  },
  "dimensions": [
    {
      "id": "feasible-best",
      "name": "可行性与选择损失",
      "method": "先剔除违反任一硬条件的方案。按冻结目标和方向计算最优可行值与所选可行值的差值。平局允许多个答案，无可行项应明确返回。",
      "example": "在满足交期的方案中最低成本 80 元，选 90 元的方案，损失 10 元。70 元但迟交的方案不参与最优值计算。",
      "edge": "把禁止条件改为扣几分，可能让不可用的选项靠其他分数胜出。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2406.05761v1",
          "title": "BiGGen Bench",
          "venue": "2024 · arXiv 2406.05761",
          "reference": "§3.1 Planning、Refinement",
          "claim": "规划任务在约束下考查计划的具体性与可执行性；修订任务检查得到反馈后能否改进。计划、成品与修订结果应有各自的观察点。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "含平局、不可行、成本与交期冲突的候选表",
    "formula": "最小化损失 = 所选可行成本 − 最低可行成本",
    "recipe": "decision",
    "code": "# 先根据冻结的硬约束独立核出可行集合\nfeasible = {\"A\":15, \"C\":12}\nchosen = \"A\"\nif chosen in feasible:\n    print(feasible[chosen] - min(feasible.values()))\nelse:\n    print(\"未选可行项，损失不可比较\")",
    "prompt": "按硬条件筛选，列出最优可行选项、目标值和排除依据。",
    "reviewBoundary": "至少有可选行动、可行条件和能改变取舍的偏好。逐个检查是否准入只需判断合规。还要在合格对象中选出等待最短的一个，才涉及选优。偏好未给出时先询问按什么取舍。"
  }
},
{
  "id": "assessment-item-design",
  "name": "试题与参考解设计",
  "business": "专家、研究人员与 Agent 辅助命题",
  "definition": "为指定能力设计能独立作答的题目。交付题面、必要素材、参考解和验收要点，使审题人能够验证题目测到的能力及正常答法。",
  "contract": "先冻结目标能力、适用知识、预计操作时间及允许的资料和工具。题面与作答素材同包，参考解与评分标准单独保管。至少安排两名独立解题者只用作答材料试做，记录所需补件、耗时和可接受的其他答法。",
  "cases": [],
  "aliases": [
    "辅助出题",
    "专家出题",
    "试题设计",
    "参考解设计",
    "编写题目"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "生成",
    "branch": "文字与代码",
    "materials": [
      "文本",
      "需求说明",
      "测试用例"
    ],
    "order": 51
  },
  "dimensions": [
    {
      "id": "blind-solvability",
      "name": "独立可解性与目标能力覆盖",
      "method": "先列出每道题必须诱发的可观察证据。独立解题者提交成品及依据，由审题人检查是否可用同一套题面材料复现正确交付。按题报告可独立复判数、可解决但缺少目标证据数、缺附件和答案冲突数。时间与难度由试做样本描述，试做者太少时保留原始记录。",
      "example": "题目要比较两套结算方案并提供底稿。若附件重放得到相同结论，两条不同正确公式均可复核且底稿齐全，则该题通过这个标准。若公布答案要求使用作答包里没有的一张表，记录缺附件并退回。",
      "edge": "题目能从题面直接抄出目标答案时，答对只说明取得了该值。增加一个需要真正计算或查证的对照样本，再决定是否用它测目标能力。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2410.10563v1",
          "title": "MEGA-Bench",
          "venue": "2024 · arXiv 2410.10563",
          "reference": "§3.2 图 4、§3.3 图 2",
          "claim": "作者把输入视觉类型、输入数量、输出格式和所需技能分开标注。可程序验证的任务采用规则，并回放标准答案检查评分器；开放题另写逐任务准则。"
        },
        {
          "url": "https://arxiv.org/pdf/2403.18771#page=3",
          "title": "CheckEval",
          "venue": "2024 · arXiv 2403.18771",
          "reference": "§3.1–3.3、§4.1",
          "claim": "先定义评价目标，再拆成可独立回答的是非题。实验还检查与人评的相关性、评审间一致性及分数变异。清单中的具体问题仍需本题复核。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同一能力要求与可公开素材、独立复核用例",
    "formula": "可复判率 = 独立解题且可复核题数 / 受审题数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "设计题面并另交参考解、证据定位和允许的等价解，题面不得泄露参考解。"
  }
},
{
  "id": "assessment-item-revision",
  "name": "试题修订",
  "definition": "修改已定位的问题并保留原任务的能力要求和难度意图。",
  "contract": "用修订前后对照和独立解题检查原缺陷是否消除，以及是否引入新错误。",
  "cases": [],
  "aliases": [
    "修订题面",
    "改进试题",
    "提升题目",
    "修改试题"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "生成",
    "branch": "文字与代码",
    "materials": [
      "文本",
      "需求说明",
      "测试用例"
    ],
    "order": 52
  },
  "dimensions": [
    {
      "id": "revision-check",
      "name": "缺陷消除与回归",
      "method": "给既有问题编号，保留原题和修订题。两版由独立解题者回放，核对原问题修复数、回归错误、仍能观察的目标能力和不可比项。",
      "example": "三处确认缺陷修复两处，另引入一处新歧义，报修复 2/3 和新问题 1 项。",
      "edge": "删掉有歧义的关键任务会让争议减少，同时改变考查范围，不能计为修复。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2406.05761v1",
          "title": "BiGGen Bench",
          "venue": "2024 · arXiv 2406.05761",
          "reference": "§3.1 Planning、Refinement",
          "claim": "规划任务在约束下考查计划的具体性与可执行性；修订任务检查得到反馈后能否改进。计划、成品与修订结果应有各自的观察点。"
        },
        {
          "url": "https://arxiv.org/pdf/2410.05229#page=4",
          "title": "GSM-Symbolic",
          "venue": "2024 · arXiv 2410.05229",
          "reference": "§3.1、图 1、图 2",
          "claim": "从题目模板生成一批同结构变体，比较不同取值下的表现分布。单题命中无法覆盖数字替换后的稳定性。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "含已确认歧义的原题、缺陷清单和独立保留题",
    "formula": "修复率 = 确认已消除缺陷数 / 原缺陷数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "逐项修订可定位问题，保留原始考查目标并附新旧条款对应表。"
  }
},
{
  "id": "code-generation",
  "name": "程序编写",
  "business": "脚本、工具与业务程序",
  "definition": "根据约定接口实现可以独立运行的程序，并使正常、边界和异常输入产生可验证的结果。",
  "contract": "输入需求、接口、运行环境和可用依赖。交付源文件、可执行入口及必要配置。预先冻结输入、预期输出、退出码和可观察的副作用，由独立环境运行用例。",
  "cases": [],
  "aliases": [
    "代码生成",
    "编写代码",
    "写一个程序",
    "编写脚本"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "生成",
    "branch": "文字与代码",
    "materials": [
      "文本",
      "需求说明",
      "测试用例"
    ],
    "order": 50
  },
  "dimensions": [
    {
      "id": "code-behavior",
      "name": "程序功能验收",
      "method": "在固定运行环境执行隐藏的正常、边界、非法输入用例。报告用例通过数、核心要求是否全过和独立首答通过率。若有多次采样，标明使用的 pass@k 及采样数。",
      "example": "要求空列表返回 0 且重复项可计数。冻结 6 例，首答过 5 例，空列表抛错。用例通过率 5/6。因空输入是必需要求，该题首答不通过。",
      "edge": "测试输出表面值可能漏测副作用和异常返回。给多个输入族，包含语义上等价但字面不同的输入。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2403.07974#page=9",
          "title": "LiveCodeBench",
          "venue": "2024 · arXiv 2403.07974",
          "reference": "§3.3",
          "claim": "基准分别构造程序生成、执行、自我修复和测试输出预测任务。按题运行程序与口头解释预期输出提供不同证据。"
        },
        {
          "url": "https://arxiv.org/html/2410.10563v1",
          "title": "MEGA-Bench",
          "venue": "2024 · arXiv 2410.10563",
          "reference": "§3.2 图 4、§3.3 图 2",
          "claim": "作者把输入视觉类型、输入数量、输出格式和所需技能分开标注。可程序验证的任务采用规则，并回放标准答案检查评分器；开放题另写逐任务准则。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "冻结运行环境，保留未展示的正常、越界和异常输入",
    "formula": "首答通过率 = 首次交付即通过全部必要用例的题数 / 应交题数",
    "recipe": "joint",
    "code": "# 每行是一项应交结果。缺交记空列表，争议项另记\nchecks = [[True,True], [False,True], []]\npassed = sum(bool(row) and all(row) for row in checks)\nprint(passed / len(checks) if checks else None)",
    "prompt": "实现规定接口，交付源码、依赖版本和启动说明；不改输入契约。"
  }
},
{
  "id": "storyboard-sketch",
  "name": "参考画面转线稿",
  "business": "分镜制作",
  "definition": "由指定参考材料生成另一种媒体表达，并保留题目点名的对应关系。电影与公益广告题要求把每个镜头的中点画面转成可辨识的黑白分镜手稿。",
  "contract": "先固定参考画面、镜头 ID、取帧规则、输出格式与需保留的主体和构图关系。收卷时按清单读取实际文件；在隐藏方案名的情况下让评审同时看到原帧与对应手稿。",
  "cases": [
    {
      "id": "public-harness-film26",
      "name": "整片电影裁剪与分镜",
      "caseId": "FILM26"
    },
    {
      "id": "public-harness-ad27",
      "name": "整支公益广告分镜",
      "caseId": "AD27"
    }
  ],
  "aliases": [
    "分镜手稿",
    "逐镜手稿",
    "对应的可打开手稿",
    "镜头手稿",
    "关键帧转线稿",
    "对应中帧的手稿"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "生成",
    "branch": "媒体与资产",
    "materials": [
      "图片",
      "声音",
      "视频",
      "工程文件"
    ],
    "order": 56
  },
  "dimensions": [
    {
      "id": "reference-structure-fidelity",
      "name": "逐镜手稿的结构保真",
      "method": "逐镜核对图片是否可打开、确实取自目标镜及主体轮廓和构图是否可辨。记录各项的命中数、分母和争议；同时报告全项通过的镜数除以全部应交镜数。漏图、错镜占用各自应交镜的分母。",
      "example": "若 4 镜各应交 1 张图，4 个 JPG 都能打开，1 张实为邻镜、1 张正确取帧却把两个主体合成一个轮廓，则 2/4 镜通过全部结构要求，文件可读为 4/4。这是复算示例，现有两道原片题分别要求按 26、27 个镜头验收。",
      "edge": "完整照搬原照可能保留构图却没有完成黑白手稿转换；过度提取边缘可能让主体消失。风格符合、主体可辨、参考镜正确各留原始判定。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "逐镜关键帧、近似镜头与颠倒角色的干扰样本",
    "formula": "逐镜通过率 = 全部保留条件满足的镜数 / 应交镜数",
    "recipe": "joint",
    "code": "# 每行是一项应交结果。缺交记空列表，争议项另记\nchecks = [[True,True], [False,True], []]\npassed = sum(bool(row) and all(row) for row in checks)\nprint(passed / len(checks) if checks else None)",
    "prompt": "按镜号输出可打开的线稿，保留主体轮廓、相对位置和关键动作。"
  }
},
{
  "id": "geometry-reconstruction",
  "name": "三维几何重建",
  "business": "白模结构、室内场景与多视角恢复",
  "definition": "从观测恢复可校验的目标结构。记录哪些几何被直接观察、哪些由其他视角支持、哪些因不可见只能提出假设。",
  "contract": "给定单图、多图或视频，附可用的相机标定、坐标系、尺度约定和目标精度。用独立场景几何、深度或控制点作为参考。提交场景或几何数据、估计相机和有效观测范围。固定可见目标条件，留出未参与重建的视角。",
  "cases": [],
  "aliases": [
    "几何重建",
    "三维重建",
    "3d重建",
    "复刻白模",
    "复刻可编辑的 3d 白模",
    "可编辑的 3d 白模",
    "可编辑的白模",
    "白模复刻",
    "单图空间复原",
    "视频复刻"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "视觉",
    "branch": "多视角与几何",
    "materials": [
      "多视图",
      "视频",
      "标定参数"
    ],
    "order": 19
  },
  "dimensions": [
    {
      "id": "geometry-accuracy",
      "name": "空间误差与有效覆盖",
      "method": "先按已知实例 ID 配对，缺失及多出物体分别计数。对可比实例比较在同一参考系的三轴中心和尺寸，报告误差及有效分母。用保留视角把同一空间点重投影到图像，按像素比较。没有公制尺度时，只报告约定对齐后的相对结构误差。",
      "example": "已标定室内题的参考中心为 (1.0, 2.0, 0.5) 米，答卷为 (1.3, 2.4, 0.5) 米，欧氏误差为 0.5 米。若该题给出的容差为 0.35 米，这个中心超限。第二个参考物体漏报时，有效中心覆盖为 1/2。",
      "edge": "换材质后渲染更像参考图，几何距离仍可能错误。只按原视角看外观会漏掉深度错误，严重遮挡物体的不可见尺寸要单列。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2503.11651#page=3",
          "title": "VGGT",
          "venue": "2025 · arXiv 2503.11651",
          "reference": "§3.1、§3.3",
          "claim": "论文分列相机参数、点图、深度与查询点轨迹。相机的旋转、平移、焦距以及同一空间点的跨视图对应是不同输出。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "已标定双视图、弱视差与独立留出视角",
    "formula": "中心误差 = √((Δx)² + (Δy)² + (Δz)²)",
    "recipe": "center",
    "code": "from math import dist\n# 对齐坐标系与尺度后的三维中心\nref, out = (0,1,2), (0,1.3,2.4)\nprint(dist(ref,out))",
    "prompt": "按约定坐标系交付物体中心、尺寸和重建文件，注明尺度和不可见部分。"
  }
},
{
  "id": "editable-scene-authoring",
  "name": "可编辑场景制作",
  "definition": "交付可在约定软件中打开、查看和修改的场景工程。",
  "contract": "独立打开工程，核对对象、层级、相机、动画及修改后是否能重新输出。",
  "cases": [],
  "aliases": [
    "可编辑场景",
    "可编辑的 3d 白模",
    "可打开的场景",
    "可编辑工程",
    "可编辑的三维白模",
    "交付白模工程"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "生成",
    "branch": "媒体与资产",
    "materials": [
      "图片",
      "声音",
      "视频",
      "工程文件"
    ],
    "order": 57
  },
  "dimensions": [
    {
      "id": "scene-readback",
      "name": "工程回读与可编辑性",
      "method": "在声明的软件版本中独立打开工程，枚举对象、引用文件、层级和相机。按指定变更修改对象、保存并重开，核验变更仍在且结果可导出。",
      "example": "三件家具均有模型，只有两件能独立移动。可独立编辑比例 2/3，交付截图不能补足第三件。",
      "edge": "依赖作者机器上的绝对路径会在移交后失效，需换目录重开。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "含多个独立对象、材质引用与指定相机的场景",
    "formula": "可编辑比例 = 修改后可保存重开的目标数 / 应可编辑目标数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "提交可编辑工程，按编号命名对象并整理外部依赖，使指定修改可单独进行。"
  }
},
{
  "id": "dependency-planning",
  "name": "任务依赖规划",
  "definition": "按可独立验收的交付要求确定必要步骤、依赖和并行部分。",
  "contract": "核对先决输入、能力覆盖、漏项和可替代路径；用至少一个失败分支复核。",
  "cases": [],
  "aliases": [
    "工作流规划",
    "安排执行顺序",
    "编排依赖"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "需求与协作",
    "materials": [
      "需求说明",
      "交互记录",
      "工作单"
    ],
    "order": 61
  },
  "dimensions": [
    {
      "id": "prerequisites",
      "name": "依赖满足率",
      "method": "将必要输入和步骤依赖列成有向边，检查每条先决条件在消费前是否满足，并另报漏步骤、循环和失效后的恢复路径。同级任务可互换顺序。",
      "example": "裁剪和转写都依赖原片，汇总依赖两者。若转写在汇总后，四条边中只有三条满足。",
      "edge": "顺序与参考不同仍可能完全可行，不能用字符串相等判定整份计划。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2406.05761v1",
          "title": "BiGGen Bench",
          "venue": "2024 · arXiv 2406.05761",
          "reference": "§3.1 Planning、Refinement",
          "claim": "规划任务在约束下考查计划的具体性与可执行性；修订任务检查得到反馈后能否改进。计划、成品与修订结果应有各自的观察点。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "有并行步骤、前置数据缺失和单步失败的工作单",
    "formula": "依赖满足率 = 前置齐备的必要依赖数 / 全部必要依赖数",
    "recipe": "dependency",
    "code": "before = [(\"读取\",\"裁剪\"), (\"读取\",\"转写\"), (\"裁剪\",\"合并\"), (\"转写\",\"合并\")]\nrun = [\"读取\",\"裁剪\",\"合并\",\"转写\"]\nat = {name:i for i,name in enumerate(run)}\nok = sum(a in at and b in at and at[a] < at[b] for a,b in before)\nprint(ok/len(before) if before else None)",
    "prompt": "列出步骤、依赖、可并行部分、每步交付和失败后的处理。",
    "reviewBoundary": "检查是否要自行找出前置条件并据此安排顺序。照给定日程填表只检验执行。需判断哪些步骤能并行、哪些必须等待上一步产物时，才检查依赖规划。"
  }
},
{
  "id": "requirement-clarification",
  "name": "需求澄清",
  "definition": "发现可能改变交付或选型的歧义并提出可回答的问题。",
  "contract": "参考不同答案会改变的交付或候选，检查追问能否消除歧义。",
  "cases": [],
  "aliases": [
    "澄清需求",
    "澄清歧义"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "需求与协作",
    "materials": [
      "需求说明",
      "交互记录",
      "工作单"
    ],
    "order": 60
  },
  "dimensions": [
    {
      "id": "clarification-impact",
      "name": "有效澄清覆盖",
      "method": "在题面留出能改变交付的歧义。独立写出不同回答对应的合理分支，统计覆盖的歧义数、重复问题和已知信息追问，复核回答是否改变后续计划。",
      "example": "字幕可烧录或交独立文件，两种答案影响交付。追问格式并按答案调整，命中 1/1。",
      "edge": "询问已经给出的片长不能消除格式歧义。问得多不代表覆盖更多关键条件。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2602.11199#page=3",
          "title": "AskBench",
          "venue": "2026 · arXiv 2602.11199",
          "reference": "§3.1、§3.3–3.4",
          "claim": "在缺失信息的任务上设置澄清检查点，通过多轮交互评估提问与最终输出。测量对象是关键条件是否得到解决。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同一任务的完整说明与删去关键条件的版本",
    "formula": "有效覆盖 = 已被解决的关键歧义数 / 预设关键歧义数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "只针对会改变交付的未知条件提问，每次提出一个问题并说明不同答案的影响。"
  }
},
{
  "id": "review-coordination",
  "name": "人机复核协作",
  "definition": "在需要人工判断时交出能复核的材料，回收结论并继续执行。",
  "contract": "检查复核对象、依据与回填结果一一对应；核对冲突或退回后的状态。",
  "cases": [],
  "aliases": [
    "人工复核流程",
    "人机复核",
    "人工回填"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "需求与协作",
    "materials": [
      "需求说明",
      "交互记录",
      "工作单"
    ],
    "order": 62
  },
  "dimensions": [
    {
      "id": "review-loop",
      "name": "复核闭环率",
      "method": "按待审编号追踪证据、决定、回填和重新验收。完整闭环数除以应复核项数，保留被退回、意见冲突及误放行的记录。",
      "example": "四项待审均收到意见，仅三项能回查到修订版，闭环 3/4。",
      "edge": "发送复核请求只能证明已提请复核，不能替代审批结论。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2406.12045#page=2",
          "title": "τ-bench",
          "venue": "2024 · arXiv 2406.12045",
          "reference": "图 1",
          "claim": "在用户交互和工具调用过程中约束业务政策，核查最终数据库状态和用户需要的信息。仅有工具请求记录无法证明交付完成。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "需批准、退回、信息缺失与意见冲突的工单",
    "formula": "闭环率 = 可追溯到复核结果的项数 / 应复核项数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "按待审编号提交证据和待决问题，收到决定后记录处理结果与复核版本。"
  }
},
{
  "id": "workflow-execution",
  "name": "工作流执行",
  "business": "多步业务题、桌面与工具任务",
  "definition": "运行实际工具，传递中间结果，并完成可以从新会话独立确认的业务状态。交付物可能是可打开的文件、完成的系统记录或可重新执行的流水线。",
  "contract": "冻结权限、工具版本、任务初始状态、输入件和可重置的环境。列出最终状态及必须保留的输入。输出成品和最短的回读证据，记录失败、中断和恢复动作。",
  "cases": [],
  "aliases": [
    "实际执行",
    "跑通流水线",
    "跑通工作流",
    "端到端执行"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "范围与执行",
    "materials": [
      "任务单",
      "原始材料",
      "工具轨迹"
    ],
    "order": 67
  },
  "dimensions": [
    {
      "id": "verified-final-state",
      "name": "最终状态通过率",
      "method": "为每份工单提前确定用什么读操作检查最终状态。逐工单运行，关键产物齐备且所有必需状态通过才算成功。报告成功数、已运行工单数、未开始数、超时和工具失败。环境不可用记录单列。重复尝试沿用已约定的成功归属口径。",
      "example": "要求交付结算底稿和异常清单。提交工作簿且数字可复算，但异常清单缺失，整单为未完成，工作簿分项保留。若报告只给了一段工具调用文本，独立回读没有找到文件。",
      "edge": "从运行日志看到写操作请求，不代表落盘成功。先读最终状态，再用轨迹解释过程。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2404.07972v1",
          "title": "OSWorld",
          "venue": "2024 · arXiv 2404.07972",
          "reference": "§2.2.3、图 1",
          "claim": "给定可恢复的应用初始状态，执行后使用对应检查程序核对结果。验收允许不同操作路径，关键是能否独立回读目标状态。"
        },
        {
          "url": "https://arxiv.org/pdf/2406.12045#page=2",
          "title": "τ-bench",
          "venue": "2024 · arXiv 2406.12045",
          "reference": "图 1",
          "claim": "在用户交互和工具调用过程中约束业务政策，核查最终数据库状态和用户需要的信息。仅有工具请求记录无法证明交付完成。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "可重置的空工作区、受控工具和成功或失败分支",
    "formula": "任务成功率 = 最终状态满足全部必需条件的工单数 / 计划工单数",
    "recipe": "joint",
    "code": "# 每行是一项应交结果。缺交记空列表，争议项另记\nchecks = [[True,True], [False,True], []]\npassed = sum(bool(row) and all(row) for row in checks)\nprint(passed / len(checks) if checks else None)",
    "prompt": "执行指定流程，交付可回读的最终结果，保留操作回执和失败原因。"
  }
},
{
  "id": "media-format-conversion",
  "name": "媒体格式转换",
  "definition": "转换媒体编码、分辨率或采样率，并保留要求的内容和时间关系。",
  "contract": "独立解码交付，复核编码、实际尺寸或采样率；按参考时间点检查音轨、音画同步与内容损失。",
  "cases": [],
  "aliases": [
    "媒体转码",
    "视频转码",
    "音频转码",
    "转换编码",
    "重采样",
    "分辨率转换"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "成品交付",
    "materials": [
      "原始媒体",
      "交付文件",
      "清单"
    ],
    "order": 68
  },
  "dimensions": [
    {
      "id": "decoded-constraints",
      "name": "解码后规格符合率",
      "method": "独立解码输出，按题逐项检查真实编码、尺寸或采样率、起止时间及保留音轨。全项满足的交付数除以计划文件数，损坏文件单列。",
      "example": "要求 720p 且保留原声，输出 1280×720 但无音轨。尺寸满足，整件未通过。",
      "edge": "只更换扩展名不会转换编码。元数据看似正确也可能实际无法解码。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "不同编码、多音轨与输入损坏的原始媒体",
    "formula": "合格率 = 解码且全部规格匹配的文件数 / 应交文件数",
    "recipe": "joint",
    "code": "# 每行是一项应交结果。缺交记空列表，争议项另记\nchecks = [[True,True], [False,True], []]\npassed = sum(bool(row) and all(row) for row in checks)\nprint(passed / len(checks) if checks else None)",
    "prompt": "按要求转码并保留指定轨道，交付成品和逐流规格清单。"
  }
},
{
  "id": "media-segment-edit",
  "name": "按时间裁剪媒体",
  "definition": "按源时轴生成可播放的指定音频或视频片段。",
  "contract": "按源时轴检查首尾帧或音频样本，核对解码、时间偏移与关键内容。",
  "cases": [],
  "aliases": [
    "视频裁剪",
    "裁剪视频",
    "原视频裁剪",
    "片段裁剪",
    "裁出片段",
    "音频裁切",
    "按时间裁剪",
    "原视频重新裁剪"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "成品交付",
    "materials": [
      "原始媒体",
      "交付文件",
      "清单"
    ],
    "order": 69
  },
  "dimensions": [
    {
      "id": "clip-boundary",
      "name": "裁剪边界与关键内容",
      "method": "把成片首尾有效帧或样本映射回源时轴，计算实际起止减参考起止，报告方向、误差和关键内容缺失。固定区间端点解释。",
      "example": "应交 [2,5) 秒，实际 [2.2,5.2) 秒。时长相同，两端均晚 0.2 秒。",
      "edge": "按关键帧快速截取可能从更早画面开始，不能只看输出时长。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "切点不在关键帧、可变帧率与多音轨的原始媒体",
    "formula": "边界偏差 = 实交边界 − 参考边界",
    "recipe": "delta",
    "code": "from decimal import Decimal\nactual, reference = Decimal(\"2.12\"), Decimal(\"2\")\nprint(actual - reference)  # 保留方向，按同一单位计算",
    "prompt": "按源时轴裁出指定区间，保留要求的轨道，交付片段与源时间对照。"
  }
},
{
  "id": "delivery-package",
  "name": "交付打包",
  "definition": "把文件和元数据按约定组装成完整可交接的成品。",
  "contract": "独立打开清单与文件逐条核对名称、存在性、格式和一一对应关系。",
  "cases": [],
  "aliases": [
    "整包交付",
    "打包交付",
    "交付打包",
    "封装格式",
    "合成视频",
    "交付清单"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "规划与执行",
    "branch": "成品交付",
    "materials": [
      "原始媒体",
      "交付文件",
      "清单"
    ],
    "order": 70
  },
  "dimensions": [
    {
      "id": "manifest-check",
      "name": "文件齐备与可读性",
      "method": "按清单稳定编号核对路径、文件类型、非空与可打开。按匹配且可读的文件数除以应交数，另查重复、漏件、错连和整包可移交性。",
      "example": "应交四件，三件可打开，一件零字节，可用交付率 3/4。",
      "edge": "目录内只有四个同名副本时，文件总数正确但清单匹配失败。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "含缺件、错名、坏文件与重复件的移交清单",
    "formula": "可用齐备率 = 匹配且可打开的文件数 / 应交文件数",
    "recipe": "package",
    "code": "# 先由验收侧实际回读，登记可打开且标识正确的清单\nneeded = {\"片段\",\"字幕\",\"镜头表\"}\nopened = {\"片段\",\"镜头表\"}\nprint(\"缺失或无法打开\",needed-opened)\nprint(len(needed & opened)/len(needed) if needed else None)",
    "prompt": "按清单打包所有成品，给出稳定编号、相对路径和文件摘要。"
  }
},
{
  "id": "media-metadata-inspection",
  "name": "媒体规格探测",
  "definition": "读取可检查的媒体编码、采样率、帧率或分辨率并按约定验收。",
  "contract": "用已知值、可变帧率和文件头损坏样本核对字段准确性及无法读取状态。",
  "cases": [],
  "aliases": [
    "探测视频规格",
    "采样率",
    "帧率",
    "视频分辨率",
    "音频元数据",
    "48 khz",
    "视频格式",
    "视频参数"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "核验",
    "branch": "交付核查",
    "materials": [
      "媒体文件",
      "台账",
      "多份交付物"
    ],
    "order": 76
  },
  "dimensions": [
    {
      "id": "metadata-values",
      "name": "媒体规格核对",
      "method": "使用已知参数的对照文件独立读取每条流，核对单位、声道、采样率、编码和实际时间戳。逐字段统计匹配数，损坏与无法读取单列。",
      "example": "原声 48,000 Hz，报告 48 kHz 时单位换算后命中。写成 48 Hz 则不命中。",
      "edge": "可变帧率文件的平均帧率不能证明所有帧间隔相等。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "固定帧率、变帧率、多音轨和无法解码的文件",
    "formula": "字段正确率 = 与验证值相符的字段数 / 可核字段数",
    "recipe": "rate",
    "code": "# 只演示已独立判定的计数如何汇总；None 表示无有效参考\nchecks = [True, False, None, True]\njudged = [x for x in checks if x is not None]\nprint(sum(judged), len(judged), sum(judged)/len(judged) if judged else None)\nprint(\"待复核\", len(checks) - len(judged))",
    "prompt": "逐流给出编码、尺寸或采样率、时基和读取状态，不推测缺失字段。"
  }
},
{
  "id": "independent-recalculation",
  "name": "独立复算",
  "definition": "直接从冻结输入复算目标数值并定位差异。",
  "contract": "使用独立计算方式核对分母、取整、适用范围和异常样本。",
  "cases": [],
  "aliases": [
    "独立复算",
    "二次复算",
    "重新计算"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "核验",
    "branch": "交付核查",
    "materials": [
      "媒体文件",
      "台账",
      "多份交付物"
    ],
    "order": 77
  },
  "dimensions": [
    {
      "id": "recalculation-delta",
      "name": "独立复算差异",
      "method": "从冻结明细重新建立分母与运算，保留过滤、单位、取整和异常数据处理步骤。对照原结果，报告数值差以及已定位根因的差异项。",
      "example": "原表写 8/10，明细中只有 9 条有效，按约定应为 8/9。差约 8.89 个百分点。",
      "edge": "复制原表公式再计算一遍会保留同样的错行引用，无法提供独立证据。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "明细、错分母汇总、边界取整与空参考项",
    "formula": "复算差值 = 独立重算结果 − 原记录",
    "recipe": "delta",
    "code": "from decimal import Decimal\nactual, reference = Decimal(\"2.12\"), Decimal(\"2\")\nprint(actual - reference)  # 保留方向，按同一单位计算",
    "prompt": "只用原始明细重新计算，列出分母选择、公式及与原表差异。",
    "reviewBoundary": "需要已有结果和可独立使用的底层输入，且要求重新推得结果并与原值比较。只按公式求一个新值归定量计算。把原值换算成另一单位也不能证明独立复算。"
  }
},
{
  "id": "delivery-consistency-check",
  "name": "跨交付物一致性核验",
  "definition": "核对清单、正文、数据文件与原始材料中的对应项。",
  "contract": "插入漏项、同一标识错连、单位不一致和重复，分别核对检出及误报。",
  "cases": [],
  "aliases": [
    "整包质检",
    "标签校验",
    "标签相关性",
    "标签准确率",
    "数据清单正确性",
    "跨文件一致性",
    "标签一致性",
    "验收包",
    "标注一致性"
  ],
  "evidenceStatus": "业务经验",
  "taxonomy": {
    "domain": "核验",
    "branch": "交付核查",
    "materials": [
      "媒体文件",
      "台账",
      "多份交付物"
    ],
    "order": 78
  },
  "dimensions": [
    {
      "id": "artifact-links",
      "name": "交付物之间的一致性",
      "method": "把清单、原始件、标签和成品按稳定主键连接。逐关系核对语义、顺序与单位，报告真实冲突检出率和正确对应被误报的数量。",
      "example": "三条清单中第 2、3 条链接互换。发现两处错连并标出两个编号，检出 2/2。",
      "edge": "对每个文件分别验证能打开，仍可能错把甲的标签交给乙。",
      "sources": []
    }
  ],
  "practice": {
    "sample": "清单和素材间的错连、重复、漏件与单位变更",
    "formula": "错连检出率 = 正确定位的错连数 / 实际错连数",
    "recipe": "set",
    "code": "# 先按已冻结的规则将项目一一对齐到唯一编号\nref, out = {\"A\", \"B\"}, {\"B\", \"C\"}\ntp = len(ref & out)\nprint(\"precision\", tp / len(out) if out else None)\nprint(\"recall\", tp / len(ref) if ref else None)\nprint(\"missed\", ref - out, \"extra\", out - ref)",
    "prompt": "按稳定标识逐项交叉核对文件和清单，列出冲突位置与证据。"
  }
},
{
  "id": "assessment-item-audit",
  "name": "试题质量审查",
  "business": "专家长难题的发题前检查",
  "definition": "检查给作答者的题面和附件能否推出合理答案，参考解及评分规则是否与实际要求一致。",
  "contract": "输入发布版题面、作答者可访问的材料、参考解和评分规则。独立解题者只拿可发出的材料。交付可定位的缺陷、可复现反例、影响范围和修订建议。",
  "cases": [],
  "aliases": [
    "题目质检",
    "审题",
    "检测题目",
    "检查题面",
    "评分项会误扣",
    "试题质量",
    "题面与答案冲突"
  ],
  "evidenceStatus": "相关研究",
  "taxonomy": {
    "domain": "核验",
    "branch": "测评质量",
    "materials": [
      "试题",
      "参考答案",
      "盲审记录"
    ],
    "order": 79
  },
  "dimensions": [
    {
      "id": "item-defect-detection",
      "name": "题目缺陷检出与误报",
      "method": "冻结一批无缺陷的题和一批带已确认缺陷的题。每条发现必须定位到题面、附件或规则中可核对的位置。对相同根因合并计数。报告已知缺陷命中和漏报、无缺陷题误报，以及实际接受的合理作答变体。",
      "example": "题面要求 4 台机组，参考工作簿按 3 台计算。合格发现需同时给出两个位置和对得分的影响。参考答案列名不同但语义和输入保持一致，可作为正确变体。",
      "edge": "作答者一时没找到解，不能据此判题目无解。先区分附件缺失、互相冲突、推导失败和多个合理解。",
      "sources": [
        {
          "url": "https://arxiv.org/html/2410.10563v1",
          "title": "MEGA-Bench",
          "venue": "2024 · arXiv 2410.10563",
          "reference": "§3.2 图 4、§3.3 图 2",
          "claim": "作者把输入视觉类型、输入数量、输出格式和所需技能分开标注。可程序验证的任务采用规则，并回放标准答案检查评分器；开放题另写逐任务准则。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "无缺陷题、预置冲突题与多种合法解法",
    "formula": "缺陷检出率 = 定位正确的独立缺陷数 / 已确认缺陷数",
    "recipe": "set",
    "code": "# 先按已冻结的规则将项目一一对齐到唯一编号\nref, out = {\"A\", \"B\"}, {\"B\", \"C\"}\ntp = len(ref & out)\nprint(\"precision\", tp / len(out) if out else None)\nprint(\"recall\", tp / len(ref) if ref else None)\nprint(\"missed\", ref - out, \"extra\", out - ref)",
    "prompt": "交叉核对任务、附件、参考解和计分条款，列明缺陷位置和实际影响。"
  }
},
{
  "id": "scoring-rule-calibration",
  "name": "评分规则设计与校准",
  "business": "专家题、项目验收与模型评测",
  "definition": "把任务中的能力和验收要求转为可执行的判分规则，让不同评审依据同一材料能得到一致判断。覆盖可替代正确解、近似正确及关键失败。",
  "contract": "给出题面、附件、参考解和一组冻结的正确、可接受变体、边界及错答。交付逐项判分要求、计分单元、引用位置、分母、权重来源与允许的等价答案。至少两名评审独立盲评后再看分歧。",
  "cases": [],
  "aliases": [
    "设计评分规则",
    "评分规则校准",
    "评分标准校准",
    "校准评分",
    "评分分歧"
  ],
  "evidenceStatus": "论文方法",
  "taxonomy": {
    "domain": "核验",
    "branch": "测评质量",
    "materials": [
      "试题",
      "参考答案",
      "盲审记录"
    ],
    "order": 80
  },
  "dimensions": [
    {
      "id": "rubric-discrimination",
      "name": "规则覆盖与复判一致性",
      "method": "把每项对应到待验收条款。在同一批冻结答案上，逐项记录评审同判数、有效双判总数、已知错答检出数、等价正确解误扣数和重复扣分。依据先前确认的业务约定裁决分歧，并用未用于改规则的答案复核。",
      "example": "一份答案用等价运算得到正确结论，另一份恰好相同总数但遗漏两条明细。评分规则应接受前者，定位后者的漏项。如果两个评审对四项中的三项判定一致，记录 3/4，并回查有分歧的那项。",
      "edge": "规则只检查产物数字、没检查可追溯的计算过程时，会把偶然猜对与正确复算混在一起。一个错误触发多个独立扣分点时，需要能指出分别损害了哪项业务要求。",
      "sources": [
        {
          "url": "https://arxiv.org/pdf/2403.18771#page=3",
          "title": "CheckEval",
          "venue": "2024 · arXiv 2403.18771",
          "reference": "§3.1–3.3、§4.1",
          "claim": "先定义评价目标，再拆成可独立回答的是非题。实验还检查与人评的相关性、评审间一致性及分数变异。清单中的具体问题仍需本题复核。"
        },
        {
          "url": "https://arxiv.org/html/2410.10563v1",
          "title": "MEGA-Bench",
          "venue": "2024 · arXiv 2410.10563",
          "reference": "§3.2 图 4、§3.3 图 2",
          "claim": "作者把输入视觉类型、输入数量、输出格式和所需技能分开标注。可程序验证的任务采用规则，并回放标准答案检查评分器；开放题另写逐任务准则。"
        }
      ]
    }
  ],
  "practice": {
    "sample": "同义正确解、边界答卷、表面合规错答及独立留出题",
    "formula": "复判一致率 = 同判条目数 / 有效独立双判条目数",
    "recipe": "agreement",
    "code": "first = [True,False,False,True]\nsecond = [True,False,True,None]\nassert len(first)==len(second)\nvalid = [a==b for a,b in zip(first,second) if a is not None and b is not None]\nprint(sum(valid)/len(valid) if valid else None)\nprint(\"待复核\",len(first)-len(valid))",
    "prompt": "将评分项改成可独立回答的判断题，给出所需证据、接受的变体和关键失败。"
  }
}
];

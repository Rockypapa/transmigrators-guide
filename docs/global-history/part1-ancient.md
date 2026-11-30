# 《穿越者指南》全球交互式历史地图 · 上古部分资料汇编（前3000年–前1年）

> 配套数据文件：`content/maps/global-eras-ancient.json`（part: ancient，共 11 期、110 个政权条目）。

## 资料来源与"示意性"说明

**主要参考资料**

- 《泰晤士世界历史地图集》（The Times Atlas of World History）
- 《剑桥古代史》（The Cambridge Ancient History）
- Wikipedia 相关条目（Early Dynastic Period、Sumer、Akkadian Empire、Third Dynasty of Ur、Hittites、Mitanni、Neo-Assyrian Empire、Achaemenid Empire、Alexander the Great、Seleucid Empire、Maurya Empire、Roman Republic、Han Dynasty、Xiongnu、Olmec 等）
- 《史记》《汉书》（夏本纪、周本纪、殷本纪、匈奴列传、大宛列传、南越列传等）；希罗多德《历史》卷四（斯基泰部分）
- UNESCO World Heritage 官方坐标（Jebel Barkal 纳帕塔、Susa 苏萨、Persepolis 波斯波利斯）

**示意性免责说明**

1. 本汇编所有疆域均为**简化的势力大致范围**，不是精确历史边界。古代绝大多数政权的边界没有、也无从有现代国界式的精确划定，图中多边形只表达"核心区在哪里、影响方向朝哪"。
2. 数据中 `disputed=true` 表示学界对该政权的**范围、存在或形态有争议，或史料严重不足**。典型如：匈奴西界无确切记载（示意图至西域以东草原）、哈拉帕与龙山"文明"尚无政权实证、乌拉尔图前 900 年时仍是部落联盟、奥尔梅克政治形态（酋邦）不明等。
3. 个别政权盛期与所在时间锚点不完全重合，条目 note 中均已注明，仅作**故地参照**：阿卡德帝国（前2334–前2154，锚点前2000时已亡约150年）、乌尔第三王朝（前2112–前2004，锚点前2000时刚亡4年）。这是为覆盖时间锚点而做的透明取舍，读者应按 note 中的实际年代理解。
4. 草原游牧政权（斯基泰、匈奴、月氏等）一律用 `tribe` 类型并标注争议；"控制程度"字段取值：core（直辖实控）/ vassal（属国藩属）/ sphere（势力范围）/ contested（多方争夺）。
5. 时间采用通行的**中年表**框架，绝对年代在不同学者著作中有数年到数十年的出入（如埃及第18王朝、赫梯年代）。

---

## 一、前3000年 · 早期文明萌芽

**格局概述**：苏美尔城邦与埃及早王朝并立于两河、尼罗河，哈拉帕与华夏龙山各自演进，克里特尚在村落阶段——人类最早的国家形态刚刚登场，世界大部分地区仍是部落与酋邦。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 古埃及（早王朝） | empire | core | 尼罗河三角洲至第一瀑布（阿斯旺）狭长河谷带 | 否 | Wikipedia: Early Dynastic Period (Egypt) |
| 苏美尔城邦 | city-states | core | 两河流域下游（乌鲁克、乌尔、埃利都、拉格什、基什） | 否 | Wikipedia: Sumer |
| 埃兰 | dynasty | core | 胡齐斯坦平原，都苏萨（48.26E/32.19N） | 否 | Wikipedia: Elam |
| 努比亚（A组文化） | tribe | core | 下努比亚（埃及最南端—苏丹北部）畜牧聚落 | 是 | Wikipedia: A-Group culture |
| 印度河（早期哈拉帕） | tribe | core | 印度河中上游与旁遮普农牧聚落 | 是 | Wikipedia: Indus Valley Civilisation |
| 华夏（龙山文化） | tribe | core | 黄河中下游（陶寺、石峁、良渚余绪） | 是 | Wikipedia: Longshan culture |
| 克里特（早期米诺斯） | tribe | core | 克里特岛，尚无宫殿文明 | 是 | Wikipedia: Minoan civilization |

**本期边界变化要点**

- 约前3100年那尔迈统一上下埃及，与两河城市化几乎同步，人类最早的国家形态登场。
- 苏美尔城邦神庙经济繁荣，楔形文字与滚筒印章使用渐广。
- 尼罗河下游统一、苏美尔城邦争雄、埃兰苏萨立都，三大早期文明格局初定。

---

## 二、前2500年 · 金字塔时代·苏美尔城邦

**格局概述**：埃及古王国大建金字塔，苏美尔城邦争霸白热化，埃兰与迦南—叙利亚城邦贸易兴盛，哈拉帕城市文明与华夏龙山各自绽放。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 古埃及（古王国） | empire | core | 尼罗河全谷至第一瀑布 + 西奈半岛北端 | 否 | Wikipedia: Old Kingdom of Egypt |
| 苏美尔城邦 | city-states | core | 两河下游（基什霸权、乌鲁克—温马争霸） | 否 | Wikipedia: Early Dynastic Period (Mesopotamia) |
| 埃兰（阿万王朝） | dynasty | core | 苏萨及扎格罗斯商路 | 否 | Wikipedia: Awan dynasty |
| 迦南—叙利亚青铜城邦 | city-states | core | 黎凡特沿海内陆（比布鲁斯、夏琐、麦吉多、埃卜拉） | 否 | Wikipedia: Ebla |
| 印度河（哈拉帕城邦） | tribe | core | 印度河流域（摩亨佐-达罗、哈拉帕、多拉维拉） | 是 | Wikipedia: Indus Valley Civilisation |
| 努比亚（凯尔玛文化） | tribe | core | 下努比亚，核心克尔玛（30.4E/19.6N） | 是 | Wikipedia: Kerma culture |
| 华夏（龙山文化） | tribe | core | 黄河中下游大遗址群 | 是 | Wikipedia: Longshan culture |

**本期边界变化要点**

- 埃及古王国进入第4–6王朝金字塔鼎盛期，约前2181年崩溃、第一中间期始。
- 卢加尔扎克西（约前2350年）一度称霸乌鲁克与温马，为阿卡德帝国先声。
- 埃卜拉王国在叙利亚进入档案时代（约前2400年起），迦南城邦与埃及海上贸易兴盛。

---

## 三、前2000年 · 青铜时代高峰

**格局概述**：埃及中王国中兴并南控努比亚至第二瀑布；两河在乌尔第三王朝覆灭后进入城邦重组；亚述商队远抵安纳托利亚，米诺斯旧王宫在克里特建立；华夏站在二里头文化前夜。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 古埃及（中王国） | empire | core | 三角洲至第二瀑布（布亨要塞） | 否 | Wikipedia: Middle Kingdom of Egypt |
| 阿卡德帝国（故地参照） | empire | core | 两河中部故地（前2334–前2154，锚点时已亡约150年） | 否 | Wikipedia: Akkadian Empire |
| 乌尔第三王朝（亡国余烬） | dynasty | core | 两河下游故地（前2112–前2004亡于埃兰） | 否 | Wikipedia: Third Dynasty of Ur |
| 埃兰（苏卡尔马赫） | dynasty | core | 胡齐斯坦，一度攻灭乌尔第三王朝 | 否 | Wikipedia: Sukkalmah dynasty |
| 古亚述 | kingdom | core | 都阿淑尔（43.26E/35.46N），商队抵卡帕多西亚 | 否 | Wikipedia: Old Assyrian period |
| 米诺斯（旧王宫） | kingdom | core | 克里特诸王宫（克诺索斯等），主导爱琴海贸易 | 否 | Wikipedia: Minoan civilization |
| 印度河（哈拉帕晚期） | tribe | core | 印度河流域，城市渐衰 | 是 | Wikipedia: Indus Valley Civilisation |
| 夏（传说王朝） | dynasty | core | 晋南豫西（二里头文化对应，争议大） | 是 | 《史记·夏本纪》 |
| 努比亚（凯尔玛文化） | tribe | core | 第三瀑布上下 | 是 | Wikipedia: Kerma culture |
| 迦南诸城邦 | city-states | core | 黎凡特，受埃及中王国影响 | 否 | 《剑桥古代史》 |

**本期边界变化要点**

- 乌尔第三王朝前2004年亡于埃兰，两河进入伊辛-拉尔萨城邦时代；阿卡德帝国已成陈迹。
- 埃及第12王朝中王国极盛，努比亚要塞线推至第二瀑布；约前1782年后衰落、喜克索斯人入踞三角洲。
- 古亚述商队活跃于安纳托利亚；赫梯人在卡帕多西亚立足（古王国约前17世纪建立）。
- 米诺斯旧王宫建立，爱琴海青铜贸易圈成形；华夏进入二里头文化前夜。

---

## 四、前1500年 · 埃及新王国·赫梯

**格局概述**：埃及18王朝驱逐喜克索斯人后称霸黎凡特；赫梯经改革走向帝国，米坦尼、加喜特巴比伦、中亚述并立两河；迈锡尼文明在希腊本土兴起；商王朝（二里岗期）入主中原。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 古埃及（新王国·本土） | empire | core | 三角洲至第四瀑布努比亚，都底比斯 | 否 | Wikipedia: New Kingdom of Egypt |
| 古埃及（黎凡特藩属） | empire | vassal | 迦南至腓尼基海岸，属国朝贡、埃及驻军 | 否 | Wikipedia: Thutmose III |
| 赫梯帝国 | empire | core | 安纳托利亚中部东部，都哈图沙（34.6E/40.0N） | 否 | Wikipedia: Hittites |
| 米坦尼 | kingdom | core | 上两河流域（都瓦舒卡尼址无定论） | 否 | Wikipedia: Mitanni |
| 巴比伦（加喜特王朝） | dynasty | core | 巴比伦尼亚（前1595年赫梯灭古巴比伦后） | 否 | Wikipedia: Kassite dynasty |
| 亚述（中亚述） | kingdom | vassal | 阿淑尔地区，大体臣属米坦尼 | 否 | Wikipedia: Middle Assyrian Empire |
| 埃兰 | dynasty | core | 胡齐斯坦 | 否 | Wikipedia: Middle Elamite period |
| 迈锡尼文明 | kingdom | core | 希腊南部本土（竖井墓王朝） | 否 | Wikipedia: Mycenaean Greece |
| 库施（凯尔玛文化） | tribe | core | 下努比亚，渐为埃及征服设总督 | 是 | Wikipedia: Kerma culture |
| 商（早商） | dynasty | core | 豫中王畿（郑州、偃师），及晋南、冀南、湖北 | 否 | Wikipedia: Erligang culture |

**本期边界变化要点**

- 埃及第18王朝驱逐喜克索斯人（约前1550年）建新王国，北征叙利亚、南并努比亚。
- 赫梯古王国经铁列平改革走向帝国；米坦尼、加喜特巴比伦、中亚述并立两河。
- 迈锡尼文明兴起，与米诺斯争夺爱琴海霸权。
- 商文化（二里岗期）扩张至晋南、河北与湖北，早商王畿奠定中原格局。

---

## 五、前1200年 · 青铜时代崩溃前夜

**格局概述**：埃及拉美西斯王朝与赫梯、亚述、巴比伦多强并立；迈锡尼宫殿文明鼎盛而脆弱；腓尼基人趁青铜崩溃前夜纵横地中海；商王朝立足殷墟，甲骨青铜极盛。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 古埃及（新王国晚期） | empire | core | 尼罗河全谷 + 努比亚，拉美西斯二世与赫梯银板和约 | 否 | Wikipedia: Nineteenth Dynasty of Egypt |
| 赫梯帝国（末期） | empire | core | 安纳托利亚大部与叙利亚北部，约前1180年亡 | 否 | Wikipedia: Hittites |
| 亚述（中兴） | empire | core | 两河北部，提格拉特帕拉沙尔一世西征 | 否 | Wikipedia: Tiglath-Pileser I |
| 巴比伦（加喜特） | dynasty | core | 巴比伦尼亚，与埃兰连年战争 | 否 | Wikipedia: Kassite dynasty |
| 埃兰 | dynasty | core | 胡齐斯坦，前1155年入主巴比伦 | 否 | Wikipedia: Middle Elamite period |
| 迈锡尼文明（崩溃前夜） | kingdom | core | 希腊本土宫殿群（迈锡尼、皮洛斯等） | 否 | Wikipedia: Mycenaean Greece |
| 腓尼基诸城邦 | city-states | core | 推罗、西顿、比布鲁斯等黎凡特海岸 | 否 | Wikipedia: Phoenicia |
| 商（晚商·殷墟） | dynasty | core | 都殷（114.3E/36.1N），王畿及四方方伯 | 否 | Wikipedia: Shang dynasty |
| 库施（凯尔玛—埃及努比亚） | tribe | core | 下努比亚，埃及总督治理 | 是 | Wikipedia: Kerma culture |
| 以色列诸部（迦南定居初期） | tribe | core | 迦南中部山区，无城墙聚落 | 是 | Wikipedia: Merneptah Stele |

**本期边界变化要点**

- 埃及与赫梯约前1259年签订银板和约，瓜分迦南—叙利亚势力范围。
- 亚述提格拉特帕拉沙尔一世西征重塑近东；赫梯约前1180年亡于海上民与内部危机，青铜时代崩溃席卷东地中海。
- 腓尼基诸邦趁势向西地中海殖民，迦太基（约前814年）将建城，字母传播。
- 晚商王畿以殷墟为中心，四方用兵频繁；以色列人进入迦南山地。

---

## 六、前900年 · 亚述复兴·周室东迁后

**格局概述**：新亚述帝国自两河崛起，乌拉尔图与米底诸部并立高原；黎凡特形成以色列、犹大、亚兰、腓尼基列国均势；西周王畿仍据关中河洛（前771年将东迁）；希腊进入古风时代，斯基泰人西迁黑海草原，奥尔梅克称雄中美洲。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 新亚述帝国 | empire | core | 两河流域至扎格罗斯西麓，都尼姆鲁德/尼尼微 | 否 | Wikipedia: Neo-Assyrian Empire |
| 乌拉尔图（奈里诸邦） | kingdom | core | 凡湖—亚美尼亚高原，约前860年统一 | 是 | Wikipedia: Urartu |
| 米底诸部 | tribe | core | 伊朗高原西部，都埃克巴塔那（48.5E/34.8N） | 是 | Wikipedia: Medes |
| 以色列—犹大王国 | kingdom | core | 迦南—巴勒斯坦，暗利王朝都撒马利亚 | 否 | Wikipedia: Kingdom of Israel (Samaria) |
| 古埃及（第三中间期） | dynasty | core | 尼罗河全谷，利比亚裔第22王朝 | 否 | Wikipedia: Third Intermediate Period of Egypt |
| 库施（纳帕塔） | kingdom | core | 尼罗河第三至第五瀑布，都博尔戈尔山 | 是 | UNESCO: Gebel Barkal |
| 西周 | dynasty | core | 宗周（关中）—成周（洛邑）王畿连线 | 否 | 《史记·周本纪》 |
| 希腊城邦（古风初） | city-states | core | 希腊本土与爱琴海北岸，城邦制度确立 | 否 | Wikipedia: Archaic Greece |
| 斯基泰（初入草原） | tribe | core | 黑海北岸草原初现 | 是 | Wikipedia: Scythians |
| 奥尔梅克（圣洛伦佐） | tribe | core | 墨西哥湾沿岸（-98.3/17.8），巨石头像 | 是 | Wikipedia: Olmec |

**本期边界变化要点**

- 新亚述帝国前911年复国西征，与乌拉尔图、大马士革亚兰三强争霸近东。
- 黎凡特列国均势：亚兰—大马士革、以色列、犹大、腓尼基、非利士并立。
- 西周前841年国人暴动、共和行政，王权中衰；前771年犬戎破镐京东迁，春秋始。
- 希腊进入古风时代，城邦与海外殖民兴起；奥尔梅克中心由圣洛伦佐转向拉文塔；斯基泰人西迁黑海草原。

---

## 七、前500年 · 轴心时代·波斯帝国极盛

**格局概述**：阿契美尼德波斯横跨亚非欧（本土核心 + 两河—黎凡特总督区 + 埃及总督区）；希腊城邦与迦太基分踞东西地中海；罗马共和国初建于拉丁姆；恒河十六雄国争雄；华夏进入战国。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 波斯帝国（伊朗高原核心） | empire | core | 伊朗高原，都帕萨尔加德/波斯波利斯/苏萨 | 否 | Wikipedia: Achaemenid Empire |
| 波斯帝国（小亚细亚—两河—黎凡特总督区） | empire | vassal | 安纳托利亚、两河、黎凡特二十行省 | 否 | Wikipedia: Achaemenid Empire |
| 波斯帝国（埃及总督区） | empire | vassal | 尼罗河全谷（第27王朝，前525年并入） | 否 | Wikipedia: Twenty-seventh Dynasty of Egypt |
| 希腊城邦 | city-states | core | 希腊本土（斯巴达、雅典、科林斯等） | 否 | Wikipedia: Classical Greece |
| 马其顿王国 | kingdom | vassal | 希腊北部，约前513年起臣服波斯 | 否 | Wikipedia: Macedon |
| 罗马共和国（初建） | republic | core | 仅限拉丁姆与第伯河两岸 | 否 | Wikipedia: Roman Republic |
| 凯尔特诸部 | tribe | core | 中欧、高卢与不列颠，酋邦林立 | 是 | Wikipedia: Celts |
| 斯基泰王国 | tribe | core | 黑海北岸（德涅斯特河—顿河草原） | 是 | 希罗多德《历史》卷四 |
| 迦太基 | empire | core | 突尼斯、撒丁大部、西西里西部、西班牙东南海岸 | 否 | Wikipedia: Ancient Carthage |
| 十六雄国 | kingdom | core | 恒河—印度河流域诸大国（摩揭陀都华氏城等） | 否 | Wikipedia: Mahajanapadas |
| 库施（纳帕塔王国） | kingdom | core | 努比亚，前712年曾建25王朝入主埃及 | 否 | Wikipedia: Kingdom of Kush |
| 东周（春秋末—战国初） | dynasty | core | 黄河—长江中下游华夏列国圈 | 否 | 《史记》 |

**本期边界变化要点**

- 前550年前后居鲁士灭米底、前546年灭吕底亚、前539年取巴比伦，波斯帝国成型；大流士一世划二十行省、王室大道与阿拉米文行政贯通。
- 希腊世界城邦竞争加剧，爱奥尼亚大起义（前499年）引发希波战争（前490年马拉松之役）。
- 罗马共和国前493年与拉丁同盟缔约，高卢人前390年洗劫罗马的创伤尚在记忆里。
- 东周王纲解纽、弭兵之后吴越崛起；孔子、老子、佛陀（约前563–前483年）同期立说，轴心时代开幕。

---

## 八、前323年 · 亚历山大帝国巅峰

**格局概述**：亚历山大十年东征打造了当时已知世界最大的帝国——西起希腊、东至印度河；战国七雄在中原变法竞赛；罗马共和国鏖战萨莫奈；印度难陀王朝积弊将覆；迦太基与凯尔特各据西地中海。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 亚历山大帝国 | empire | core | 希腊—埃及—两河—伊朗—中亚—印度河 | 否 | Wikipedia: Alexander the Great |
| 战国七雄 | kingdom | core | 华夏列国圈（秦楚齐燕韩赵魏） | 否 | 《史记》 |
| 匈奴（战国末） | tribe | core | 阴山—河套以北小部 | 是 | 《史记·匈奴列传》 |
| 斯基泰 | tribe | core | 黑海北岸，渐受萨尔马提亚西压 | 是 | Wikipedia: Scythians |
| 罗马共和国 | republic | core | 拉丁姆、坎帕尼亚、萨宾（第二次萨莫奈战争中） | 否 | Wikipedia: Roman Republic |
| 迦太基 | empire | core | 突尼斯、撒丁、西西里西部、西班牙海岸 | 否 | Wikipedia: Ancient Carthage |
| 难陀王朝（摩揭陀） | kingdom | core | 恒河中游，都华氏城 | 否 | Wikipedia: Nanda Empire |
| 伊特鲁里亚 | city-states | core | 意大利中部（维伊、切尔韦泰里等） | 否 | Wikipedia: Etruscan civilization |
| 萨莫奈（意大利中南部） | tribe | core | 意大利中部山地部落联盟 | 否 | Wikipedia: Samnites |
| 凯尔特诸部（高卢） | tribe | core | 高卢—中欧，拉特纳文化早期 | 是 | Wikipedia: Gauls |

**本期边界变化要点**

- 前334–前323年亚历山大东征，前330年大流士三世败亡，波斯帝国并入马其顿版图。
- 前323年6月巴比伦分封协议破裂，继业者（安提柯、托勒密、塞琉古、卡山德）割据战争开始。
- 战国七雄合纵连横激化，前318年六国合纵攻秦；印度难陀王朝积弊将覆。
- 罗马陷第二次萨莫奈战争苦战；迦太基与叙拉古在西西里拉锯。

---

## 九、前250年 · 罗马共和国崛起·孔雀王朝

**格局概述**：罗马已统一意大利并夺取西西里、撒丁；阿育王的孔雀王朝佛法广被南亚；塞琉古坐镇西亚而中亚渐裂；秦并六国在即；斯基泰受萨尔马提亚西压。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 孔雀王朝 | empire | core | 南亚大部（除泰米尔南端），都华氏城 | 否 | Wikipedia: Maurya Empire |
| 罗马共和国 | republic | core | 意大利半岛大部 + 西西里（首个海外行省） | 否 | Wikipedia: Roman Republic |
| 塞琉古帝国 | empire | core | 叙利亚—两河—伊朗—中亚，都安条克 | 否 | Wikipedia: Seleucid Empire |
| 托勒密埃及 | kingdom | core | 埃及、昔兰尼加与东地中海岛屿，都亚历山大港 | 否 | Wikipedia: Ptolemaic Kingdom |
| 马其顿王国 | kingdom | core | 马其顿本土 + 希腊争衡 | 否 | Wikipedia: Antigonid dynasty |
| 迦太基 | empire | core | 北非本土 + 西班牙新基地（哈米尔卡·巴卡） | 否 | Wikipedia: Ancient Carthage |
| 秦（统一前夜） | dynasty | core | 关中、巴蜀、汉中、南郡、南阳、河东，都咸阳 | 否 | 《史记·秦本纪》 |
| 山东六国（韩赵魏齐楚燕） | kingdom | contested | 太行以东至海、淮泗以南列国残域 | 否 | 《史记》 |
| 匈奴（头曼单于） | tribe | core | 阴山—河套以北，尚弱于东胡、月氏 | 是 | 《史记·匈奴列传》 |
| 斯基泰 | tribe | core | 黑海北岸，希腊化城邦环绕 | 是 | Wikipedia: Scythians |
| 大夏（希腊-巴克特里亚） | kingdom | core | 阿姆河以南（今阿富汗北部），都巴克特拉 | 否 | Wikipedia: Greco-Bactrian Kingdom |

**本期边界变化要点**

- 罗马前264–前241年第一次布匿战争取胜取得西西里，前238年夺取撒丁与科西嘉。
- 阿育王（约前268–前232年在位）孔雀王朝达极盛，羯陵伽之役（前261年）后皈依佛法。
- 塞琉古帝国渐裂：巴克特里亚（约前256/前246年）、帕提亚（约前247年）先后独立。
- 秦变法后连横瓦解六国，前260年长平之战赵括全军覆没；斯基泰受萨尔马提亚西压。

---

## 十、前200年 · 楚汉相争·罗马败迦太基前夕

**格局概述**：前202年刘邦称帝建汉，白登之围（前200年）余波未平；冒顿匈奴称霸草原；扎马之战（前202年）已定西地中海霸权；希腊化列国并立，孔雀帝国崩解在即。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 西汉（中央直辖诸郡） | dynasty | core | 关中、巴蜀、汉中、南郡、南阳、三河等十五郡，都长安 | 否 | 《史记》《汉书》 |
| 汉初诸侯王国（关东诸国） | kingdom | vassal | 齐楚赵燕梁淮阳淮南吴代长沙等同姓王国 | 否 | 《史记》 |
| 南越国 | kingdom | vassal | 岭南—越北，都番禺，名义臣汉 | 否 | 《史记·南越列传》 |
| 匈奴（冒顿单于） | tribe | core | 大漠南北草原帝国，西界无确载（示意至西域以东） | 是 | 《史记·匈奴列传》 |
| 罗马共和国 | republic | core | 意大利 + 西西里、撒丁、科西嘉、西班牙大部 | 否 | Wikipedia: Roman Republic |
| 迦太基 | empire | core | 北非本土 + 西班牙（汉尼拔远征意大利中） | 否 | Wikipedia: Ancient Carthage |
| 塞琉古帝国 | empire | core | 叙利亚—两河—伊朗，安条克三世短暂复兴 | 否 | Wikipedia: Seleucid Empire |
| 托勒密埃及 | kingdom | core | 埃及全谷 | 否 | Wikipedia: Ptolemaic Kingdom |
| 马其顿王国 | kingdom | core | 马其顿 + 希腊大部（腓力五世） | 否 | Wikipedia: Philip V of Macedon |
| 孔雀帝国（衰亡） | empire | core | 南亚大部，诸王暗弱 | 否 | Wikipedia: Maurya Empire |
| 大夏（希腊-巴克特里亚） | kingdom | core | 大夏本土 + 南下犍陀罗、旁遮普 | 否 | Wikipedia: Greco-Bactrian Kingdom |
| 努米底亚（马西利部） | kingdom | core | 北非内陆（今阿尔及利亚东北），亲罗马 | 否 | Wikipedia: Numidia |

**本期边界变化要点**

- 前202年刘邦称帝建汉、同年10月扎马之战罗马败迦太基，东亚与地中海格局同时定型。
- 冒顿统一匈奴（前209年），南收河套、北服浑窳，汉初和亲纳贡。
- 安条克三世东征西讨，塞琉古短暂复兴；孔雀帝国前185年将亡于巽伽。
- 希腊同盟内耗、罗马东扩前夜；大夏德米特里南下印度。

---

## 十一、前100年 · 西汉极盛·罗马共和晚期

**格局概述**：汉武帝拓边河西、经略西域，西汉势力极盛；匈奴漠北之战后北徙仍盛；罗马称霸地中海、东方行省体系成形；安息西取两河，塞琉古萎缩，大月氏据有大夏，印度巽伽王朝代孔雀。

| 政权 | 类型 | 控制 | 大致范围 | 争议 | 出处 |
|---|---|---|---|---|---|
| 西汉（武帝极盛） | empire | core | 华夏 + 河西四郡 + 岭南 + 朝鲜北部四郡，丝路凿空 | 否 | 《史记》《汉书》 |
| 匈奴（且鞮侯单于） | tribe | core | 蒙古高原—漠北草原（苏武出使被拘即此期） | 是 | 《史记·匈奴列传》 |
| 罗马共和国 | republic | core | 环地中海诸行省（意大利、西班牙、阿非利加、希腊、亚细亚等） | 否 | Wikipedia: Roman Republic |
| 塞琉古帝国（衰微） | empire | core | 叙利亚一隅，王室内战 | 否 | Wikipedia: Seleucid Empire |
| 托勒密埃及 | kingdom | core | 埃及全谷，罗马监护阴影下 | 否 | Wikipedia: Ptolemaic Kingdom |
| 努米底亚（统一） | kingdom | core | 今阿尔及利亚—突尼斯内陆，都锡尔塔 | 否 | Wikipedia: Numidia |
| 本都王国 | kingdom | core | 小亚黑海沿岸（米特拉达梯六世即位） | 否 | Wikipedia: Kingdom of Pontus |
| 帕提亚（阿萨息斯帝国） | empire | core | 伊朗高原 + 两河（前141年占塞琉西亚） | 否 | Wikipedia: Parthian Empire |
| 大夏（希腊-巴克特里亚余部） | kingdom | core | 兴都库什以北残部，约前130年亡于月氏 | 否 | Wikipedia: Greco-Bactrian Kingdom |
| 月氏（西迁据大夏） | tribe | core | 阿姆河以北，分五部翕侯（西界南界无确载） | 是 | 《史记·大宛列传》 |
| 巽伽王朝（印度） | kingdom | core | 恒河中游，都华氏城 | 否 | Wikipedia: Shunga Empire |

**本期边界变化要点**

- 西汉前119年漠北决战后匈奴北徙，前121–前111年河西置郡、前111年南越入版图、前108年灭朝鲜置四郡，丝路凿空。
- 罗马前133年帕加马遗赠、前96年昔兰尼加遗赠，前112–前105年朱古达战争，东方行省体系成形。
- 帕提亚米特里达特二世西取两河（前141年），塞琉古退守叙利亚一隅。
- 大月氏约前145年据大夏，希腊-巴克特里亚亡；印度巽伽王朝代孔雀。

---

## 附：编辑取舍备忘

- **阿卡德/乌尔第三王朝**：盛期（前2334–前2004年）无对应锚点，均置于前2000期并注明"故地参照/亡国余烬"，避免在锚点年份谎称其存在。
- **一个大政权拆多个条目**：前1500年埃及（本土 core + 黎凡特藩属 vassal）、前500年波斯（核心 + 两个总督区 vassal）、前200年西汉（直辖 core + 诸侯王国 vassal + 南越 vassal），均用于表达控制程度差异。
- **西汉/战国表述**：前323、前250年用"战国七雄/秦+六国"；前200年起拆为"直辖—诸侯—南越"以体现郡国并行；前100年统一为武帝极盛版图。
- **争议条目统计**：共 28 个政权标 disputed=true，集中于史前文化（哈拉帕、龙山、凯尔玛、奥尔梅克）、草原游牧（斯基泰、匈奴、月氏）与形成期国家（乌拉尔图、米底、以色列诸部、伊特鲁里亚前身）。
- **坐标核对**：纳帕塔（31.83E/18.54N）、麦罗埃（33.75E/16.94N）、苏萨（48.26E/32.19N）、帕萨尔加德（53.18E/30.20N）等关键坐标已经 UNESCO/Wikipedia 来源核实（注意：库施都城纳帕塔并非 33.3E/19.1N，该坐标实近 Abu Hamed）。

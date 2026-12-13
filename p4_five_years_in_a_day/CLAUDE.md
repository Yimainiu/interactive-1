# P4: Five Years in a Day

这个文件只管 `p4_five_years_in_a_day/` 文件夹。仓库里的其他练习和项目不按这里的规则来。

这个项目是从练习 `3d_reconstruction_test/`（主页 EXERCISE 里的 "3D Reconstruction Test"）复制出来的，放在主页 PROJECTS 里，链接文字是 "P4: Five Years in a Day"。**以后只改这个文件夹**，`3d_reconstruction_test/` 留作存档，不再改动。

## 项目名称

**Five Years in a Day**
An Interactive Poem — Documenting an Industrial Design Student’s Life at CCA

网页标题和左上角面板用的是正式名称 "Five Years in a Day"（原来叫 "Before the Sun Rises"）。

整个作品是一首现代诗，分三节，一幕一节（全文在 `poem.js`）：I. Old Entrance（下午，入学第一天），II. ID Studio（深夜，大学中段），III. Main Gate（清晨，离开与毕业）。人称从 I 到 we 再回到 I，全用过去时；"Hello, CCA." 和 "Goodbye, CCA." 一首一尾。

页面是用 three.js 根据照片和无人机素材重建的学校场景，风格是低多边形（low-poly）。
三个场景是同一种画风、不同的天气和时刻：Old Entrance 是雨天，ID Studio 从傍晚到深夜，Main Gate 是清爽微凉的清晨。
线上地址：https://yimainiu.github.io/interactive-1/p4_five_years_in_a_day/p4_five_years_in_a_day.html

## 工作规则

- 用中文回复。
- **直接在 `main` 上提交并 push，不要新开分支，也不要开 PR。**
- 提交信息用 `UpdateNN(FiveYearsInADay)` 格式。NN 是上一条提交的编号加 1（编号接着原来的 `UpdateNN(3DReconstructionTest)` 往下排，复制出 P4 的是 Update115），可以先用 `git log --format=%s | head` 查一下。
- 只改用户要求的东西。删除某个物体时，把只给它用的函数、颜色和图层一起删干净，但不要动其他物体。
- 用户常常发截图，用红笔圈出要改的位置。改之前要先在代码里找到对应的物体，确认找对了再动手。

## 文件结构

- `p4_five_years_in_a_day.html`：页面结构和右下角的控制面板，包括 Poem、Scene、Display、Style、View、Show。控制面板在页面**右下角**（左上角是诗的面板，右下原来的操作提示 `#hint` 挪到了左下角，字号 1rem）。面板右上角的 Hide 按钮（`#controls-toggle`）可以把面板收成右下角的一个 "Show controls" 小按钮。面板默认是收起的；看的人展开过，就记在浏览器的 localStorage 里（`controls-open`），下次打开还是展开。three.js（0.180.0，原来是 0.169.0，为了 Spark 升级的）和画高斯泼溅的 Spark（`@sparkjsdev/spark` 2.4.0，要求 three.js 0.180 以上）放在 `vendor/` 里，由 importmap 指向本地（原来从 CDN 加载；为了作品在展览电脑上不联网也能跑，改成本地的），不需要安装任何东西。`vendor/three/` 只有用到的文件：`build/three.module.js`、`build/three.core.js`，`examples/jsm/` 下的 `controls/OrbitControls.js`、`loaders/GLTFLoader.js`、`utils/BufferGeometryUtils.js`、`postprocessing/Pass.js`（Spark 要用），加上 LICENSE；`vendor/spark/` 是 `spark.module.js` 和 LICENSE。以后要用新的 three.js 插件，记得把它（和它 import 的文件）也下载进 `vendor/three/examples/jsm/`。左上角的 "Home" 链接是绝对地址 `https://yimainiu.github.io/interactive-1/index.html`（原来是相对的 `../index.html`；单独交出这个文件夹时相对地址会坏）。
- `p4_five_years_in_a_day.js`：主程序，负责渲染器、相机、视角切换、照片和模型的切换、面板，以及按场景的要求跳到下一个场景（`{ to, toward }`，见"场景文件的约定"）。
- `p4_five_years_in_a_day.css`：样式。
- 光标（`#cursor`）：鼠标在画布上时，系统光标藏起来（CSS 里 `@media (hover: hover) and (pointer: fine)` 下 `#scene { cursor: none }`），换成跟着鼠标走的"双轴陀螺仪"：中心一个点，横竖两个椭圆轨道（`.cursor-h`、`.cursor-v`）各带一个小三角箭头，像 3D 软件里 orbit 环绕的光标，提示这个世界可以自由转动着看（原来的"圆环 + 两段短弧"像瞄准镜，已换掉）。平时两条轨道交替轻轻"呼吸"（`cursor-breathe-h` / `-v`，横的变扁、竖的变窄，错开半拍；系统设了减少动态效果时不动）。天暗（`body.dark`）时是纸色，亮时是墨色。按住拖动时呼吸停住、中心点收紧（`drag`），箭头沿着轨道跟着手走：左右拖动走横轨道，上下拖动走竖轨道（主程序的 `orbits` 和 `placeArrows()` 按椭圆参数角算箭头的位置和朝向）；移到亮着光点的东西或能打开 3D 扫描的东西上时，两条轨道收拢淡出，换成一个放大的圆环，发珊瑚色的光（`hot`，和光点同色）。只有当前亮着光点的东西才算（`scans.js` 的 `pick()` 现在也返回 `obj`，看它的 `userData.dot.visible`），没有光点的小人、门口光点出来之前的围栏都不发光。鼠标移到面板、弹窗、照片集、结局卡上时，它离开了画布，自制光标藏起来，恢复系统光标。手机和平板上不出现。主程序的 `lookUnder()` 每帧最多查一次鼠标下面是什么（鼠标没动时每 8 帧查一次，镜头飞的时候也能跟上），同时调用场景的 `hover()`（见"场景文件的约定"）。
- 开场：页面加载时是一张白屏（`#slate` 带 `instant`），场景建好后白屏直接淡出到第 1 幕（`openOn()`），没有项目名页，也没有第 1 幕的标题卡（这两页已删掉）。只写场景的链接（如 `#studio`）直接进那一幕；带视角的链接（如 `#gate/entrance`）连淡出也跳过，直接停在那个视角。进第 2、3 幕（从门进工作室、工作室入夜后去正门，或点场景按钮）也只是一片白淡入淡出，没有文字、横线和照片（`#slate` 带 `blank` 时里面的东西全部隐藏）。只剩结局的 "Goodbye, CCA." 卡。
- `atmosphere.js`：三个场景共用的画面和渲染流程。给每个场景加天空穹顶和雾，再按面板 Style 选中的画法（style）把整幅画面画到屏幕上。每个场景用自己的 `mood` 描述天气，这里每帧读取一次；同一种天气用哪种画法来画，由 style 决定。
- `styles/`：五种画法，每种一个文件，面板 Style 里各有一个按钮。默认是 Paper。three.js 升到 0.180 后只检查了默认的 Paper（用户说其他画法不重要，出了问题可以删掉），其他四种没有再看过。
  - `paper.js`（Paper）：原来的样子。把场景原样"印"在纸上：调色、降饱和、纸的纤维和颗粒、四角压暗。不给物体描边。
  - `little_prince.js`（Little Prince）：绘本水彩。颜色又薄又亮，线条像手画的一样微微歪斜，颜色在湿的地方晕开、在干的边缘积深，四周留出白纸；天空里画着黄色的星星和几颗小行星。
  - `starry_night.js`（Starry Night）：梵高式的厚涂油画。天空卷成漩涡，有带光环的星星和一弯月亮；整幅画由顺着形状走的笔触铺成，平的地方用长笔触，有细节的地方用小笔触，颜料有厚度。
  - `deep_sea.js`（Deep Sea）：水下的粒子水墨。冷流是蓝到绿，暖流是紫到橙到金；物体的轮廓顺着水流散成颗粒，亮处发光，有向上漂的光点、顺流的金粉和从水面照下来的光柱。
  - `mosaic.js`（Mosaic）：参考 littleprince.dev 主视觉的小色块水彩（只借技法和配色，没有用它的素材）。物体由一个个不规则的小笔触（按 CSS 像素算的 Voronoi 格子，间距 `DAB`）拼成，每块颜色略有深浅冷暖，边缘积色、块与块之间露一点纸；块的中心落在物体上就盖满整块，所以轮廓是毛茸茸的。场景里本来就有细节的地方（比如墙上的字）让给原像素。天空不管几点都是深海军蓝水彩，带金色四角星（会闪）和细碎的小星点；`dark: true`。线框模式不画色块，线提亮到纸色。
- `ambience.js`：在浏览器里实时合成的环境声，不用音频文件：`rain`（雨声）、`room`（傍晚空楼里的低鸣）、`morning`（清晨的鸟叫和一点风）。浏览器要求先有点击或按键才能出声，所以第一次点击时才会启动；每种声音第一次用到时才生成。
- `scans.js`：3D 扫描弹窗。场景里只要有物体带 `userData.scan = { src, title, note, turn }`，就会出现发光的小点，点开后加载对应的模型：`.glb` 用 GLTFLoader；高斯泼溅（`.ply`、`.spz`、`.splat`、`.ksplat`、`.sog`）用 Spark 的 `SplatMesh`（`loadSplat()`；Spark 第一次打开泼溅时才加载，弹窗的小场景里再加一个 `SparkRenderer`）。`turn` 可选，是把模型转正用的四元数 `[x, y, z, w]`；泼溅的居中和对镜头用它自己的范围（转正后、只算看得见的泼溅点，不算周围那层淡雾，每个轴两头各去掉 `trim` 比例的离群点，默认 0.2%（`TRIM`），存在 `userData.box` 里，`frame()` 用）；比这个范围大 15% 以外的泼溅点（漂浮的杂点）不画（`KEEP`，在着色器里把透明度设成 0）。`zoom` 可选，镜头比按外接球算的距离再近多少（扁平、宽的模型用 0.8 左右）。小 3D 视窗是一个类 `ScanView`（渲染器、小场景、镜头、OrbitControls、模型缓存、Spark、成形动画），弹窗用一个，照片集里的 3D 扫描页用另一个（见 `sketchbook.js`）。泼溅每次打开都有一段约 3.6 秒的"成形"动画，照用户给的一段高斯泼溅生成视频做（`SWEEP`、`sweepModifier()`、`reveal()` / `stepReveal()`）：弹窗的模型区域换成深色底（`.viewer-box.night`，只对泼溅；标题说明那一栏不变）；先是 1 秒稀疏闪烁的点云（每个泼溅缩成约 0.35 毫米的点，颜色提亮、会闪），整张卡同时、各点错开地浮现；然后 1.6 秒里从卡片中心往外填满（按卡片平面上离中心的距离，带一点噪声），刚填到的部分先是模糊的实体（泼溅放大 2.5 倍、透明度降到六成），边缘是一圈珊瑚色（和光点同色；视频里是蓝紫色，用户选了珊瑚色）的闪点，没有扫描线；每处填到后再用 0.8 秒缩回原样、显出细节，所以中心最先清楚、边缘最后清楚。同时镜头从 1.35 倍远处慢慢推近到原来的取景。成形时卡片正对镜头、不自动旋转，成形后才开始慢慢转；拖动或缩放会接管镜头（不再推近）。这是用 Spark 的 `objectModifier`（dyno 着色器）逐点改大小、颜色和透明度做的，`t` 是 `dynoFloat`，每帧改完要 `updateVersion()`；卡片平面（转正后的"右"和"上"）、中心和最远距离在 `loadSplat()` 里算好传进去。（上一版是从下往上的珊瑚色扫描线，用户说和视频不像，已换掉。）带 `userData.marker = true` 的物体也有同样的小点（配合 `userData.action`，点击交给场景自己的 `click()` 处理），场景可以用 `obj.userData.dot.visible` 把小点藏起来。小点默认在物体正上方，设了 `userData.dotAt = [x, y, z]` 就放在这个位置（Old Entrance 门右边的读卡器就是这样把小点放在读卡器左边）。小点直径 0.34 米，但在屏幕上不会小于约 30 px（`DOT.minPx`，`pulseMarkers()` 按小点到镜头的距离放大；原来第三幕远处的光点只有七八个像素，很难点中）。`pick()` 先看鼠标正下方能点的东西；没点中时，屏幕上离鼠标 28 px 以内（`DOT.snapPx`）最近的亮着的光点也算点中（`nearestDot()`，光点画在所有东西上面，被挡住的也算），所以不会误点到光点旁边的地面上；正下方是自己的光点已经灭了的东西（第三幕点过之后的小人）时，也让给旁边亮着的光点。光标的 `hot` 状态用的是同一个 `pick()`，鼠标一进这个范围就变成珊瑚色圆环。扫描的 `onClose()` 在弹窗关掉时调用，Old Entrance 用它推进第一节诗（见 `scenes/old_gate.js`）。（原来的弹窗引语 `quote` 和语音 `voice` 已删掉。）
- `sketchbook.js`：工作室里弹出的"一叠照片"。`SETS` 里有四组：`sketches`（草图，图片在 `sketches/`，从用户 9 月 17 日和 9 月 24 日的草图本里选的，已经压缩并加深了铅笔线）、`whiteboards`（两张白板照片，`photos/whiteboard_ring.jpg`、`photos/whiteboard_print.jpg`）、`pinups`（3D 打印机弹出的，五页，照片和 3D 扫描穿插：钢笔草图照片 `photos/pinup_pens.jpg` → 钢笔的扫描 `models/pen.spz` → 咖啡机草图照片 `photos/pinup_espresso.jpg` → 咖啡机的扫描 `models/coffee_machine.spz` → 工作台的扫描 `models/desk.spz`）和 `ceramics`（陶艺角的两张照片：釉料测试杯 `photos/ceramics_glazes.jpg`、贴满参考图和草图的墙 `photos/ceramics_wall.jpg`）；后两组都压到 1600×1200，每组有自己的长宽比 `aspect`。`showPages(name, then)` 摊开一组，点最上面一页它会滑走、压到最下面，Esc 或 × 收起，收起后调用 `then()`（底下的提示只写 "Click the page for the next one"，不写 Esc；关闭按钮的读屏名字是 "Close"）。一页可以是 3D 扫描而不是照片：`{ model, title, date }`，还可以写 `turn`、`trim`、`zoom`（意思和 `scans.js` 一样）。扫描页是一张深色的纸（`.sketch.scan`，`#11131a`，和学生卡弹窗的深色底一样），整组只有一块画布（`.sketch-canvas`）和一个 `ScanView`，哪张扫描页在最上面，画布就挪到哪张上（`placeModel()`），模型在那里重新播一遍成形动画，然后慢慢自转；翻走或收起后就不再渲染（自己的 `requestAnimationFrame`，只在照片集打开时跑）。摊开一组时，组里的扫描按顺序在后台加载（`preload()`），还没加载好时页面中间显示 "Loading…"。在扫描页上拖动是转模型，不会翻页（按下和松开离得超过 6 px 就不算点击）；只点一下照样翻页；这一页的提示换成 "Drag to turn · click for the next one"。三个扫描：钢笔（白盘子上的钢笔、笔帽和一张卡片，`zoom` 0.8）、咖啡机（转了 45°，成形时看到正面和一个侧面，`zoom` 0.85）、工作台（"Desk"，摆满东西的工作台，四周杂点多，`trim` 0.5%，`zoom` 0.8；标题是暂定的）；扫描文件是用户给的 `.spz`（压缩的高斯泼溅格式，比 `.ply` 小很多）。白板由 `useBoard()` 调用；桌上三样东西弹哪一组写在 `scenes/id_studio.js` 的 `PAGES` 里（草图 → `sketches`，打印机 → `pinups`，显示器 → `ceramics`），由 `useThing()` 调用，收起后才出下一样东西（显示器之后是吊灯）。
- `poem.js`：整首诗的文字，改诗只改这里。`POEM.title` 是作品名（左上角面板的标题从这里取）；`POEM.gate` / `studio` / `main` 是三节，各有 `number`（I. II. III.）、`stage`（标题卡上的小字）、`place`（标题卡大标题）、`open`（这一节在面板里的第一句，场景有标题卡时也印在卡上；可以不写，现在三节都没有：第一句都要点了光点才出现）和 `lines`（随互动出现的句子，每句有默认时间 `time` 和 `text`）；`POEM.main.goodbye` 是结局卡片和全诗最后一句。场景文件的 `title`、`card` 和结局标题都从这里取。
- 左上角面板（`#poem`）：标题下面是"到目前为止的诗"。每进入一幕，就加上这一节的标题（如 "I. Old Entrance"）、小字和开头一句；之后每出现一句字幕，就把这句（连同时间）加到这一节末尾，新句子会淡入，面板太长时自己滚动到最新一句。三节总是按 I、II、III 的顺序排，句子按出现的先后排；同一句只加一次。整页刷新后才清空。结局时把 "Goodbye, CCA." 加在最后，点 "Walk back in" 后就能看到完整的最后一节。手机上面板不显示诗（太占地方），诗句只在屏幕上方的字幕里出现。
- 完整诗页面（`#whole-poem`）：控制面板最上面一栏 Poem 里的 "Read the whole poem" 按钮（`#poem-open`）打开。全屏一层半透明暗底，中间一张纸色的页面：居中的标题 "Five Years in a Day" 和小字 "An Interactive Poem"，下面三节，每节是节名、时刻与阶段、带时间的诗句（样式和左上角面板一样，只是放大），最后是居中斜体的 "Goodbye, CCA."。不管走到哪里都显示全诗，内容全部由主程序的 `fillWholePoem()` 从 `poem.js` 生成（第一次打开时），所以改诗只改 `poem.js`。太长时页面自己滚动；右上角 ×、Esc、点暗底都能关上，场景在后面照常运行。
- `#caption`：屏幕下方的一行"诗句"（时刻加一句话；最宽 46rem，长句子会折成两行）。场景用 `{ verse }` 事件请求一句（见下面"场景文件的约定"），主程序把它排进队列，两句之间至少隔 3.8 秒（`VERSE_GAP`），免得一句还没读完就被下一句盖掉；切换场景时没出来的句子会丢掉。
- `scenes/lowpoly.js`：所有场景共用的建模工具，包括 `box`、`cyl`、`bar`、`place`、`makeLayers`、`standingPerson`、`rand`/`reseed` 等。单位是米。
- `scenes/old_gate.js`：场景 1 · Old Entrance（文件名还是 old_gate，场景的内部名字还是 `gate`），雨天。第一节诗在门口演完（文件里的 ENTRY 部分）：标题卡上没有诗句；进入场景后光点在门把手上，点它出第一句 "The first time, I came in through this door."，镜头用 2.4 秒平滑推到 Entrance 视角（只在第一次点门时），光点移到门禁读卡器；点读卡器弹出 3D 扫描的学生卡（弹窗里没有诗句，也没有声音）：现在是用户自己扫的高斯泼溅 `models/access_card.ply`（8679 个泼溅点，约 2 MB，真实尺寸 56×86 毫米，正面是用户的照片和名字、背面是文字）；扫描时卡是斜放、照片朝下的，`turn` 把它立起来、照片朝向镜头。原来的网格模型 `access_card.glb` 已删掉；关掉弹窗后 "Hello, CCA." 像其他诗句一样出字幕，光点回到门上；再点门出最后一句 "I did not know yet how long the afternoon would be."，这句真正出现在字幕上 2.5 秒后（`IN_AFTER`，用 verse 事件的 `then` 回调计时，所以排队晚出来也来得及读）镜头往门里推，经过一片白进入 ID Studio。门不再是一点就进的 portal（`doorway.userData.action = "door"`，由场景的 `click()` 处理）；每次进入场景（`enter()`）都从头开始，光点回到门上。场景里在下雨（雨丝和地面水花，`buildRain()` / `stepRain()`），属于 "Rain" 图层；这个图层打开时会播放雨声。地面是湿的，有积水（`buildPuddles()`）；门和一部分二楼窗户亮着暖光；门上两张白色告示是迎新告示，左扇 "Welcome"，右扇两行 "Orientation / Today"（"Hello, CCA." 留给学生卡），字是 CCA 的青绿色 RGB(86, 188, 179)，画在 canvas 上的贴图（`signMaterials()`，每张按自己的字挑最大能放下的字号，`\n` 换行；材质放进共用的 `materials`，线框模式下也会变成线）；行道树随风轻晃。停车场最外沿（`SITE.front` 那条边）是一排帐篷和一个蓝色篷布棚（`buildCamp()`，属于 "Tents" 图层），只有两个人，属于 "People" 图层：一个坐在红帐篷里（这顶帐篷门朝停车场、门帘卷起，`domeTent(..., open = true)` 在正面切出开口，从外面看得见里面），一个盖着毯子睡在棚下的床垫上（`sleepingFigure()`）。
- `scenes/id_studio.js`：场景 2 · ID Studio，从傍晚开始。进场时只有带同心圆的那块白板上有光点（`touch("board", …)`）；点它弹出两张真实白板的照片，收起后出第一句诗 "6:30 PM · In the cold studio, we were ravens. The night had just begun."（`poem.js` 里 `studio.lines.ravens`，这一节没有 `open`），然后桌上三样东西才按顺序一样一样出现（`boardSeen`；之前点它们没反应）：草图 → 3D 打印机 → 显示器（`WORK` 的顺序；打印机那句是 9:15 PM "The printer hummed through a long job. We waited."，显示器那句是 11:40 PM "We rebuilt the model, again."；时间按点的先后取 `CLOCK`），同一时间只有一个光点，每出现一个，镜头就用 2.4 秒飞到看得清它的位置（`SEE` 里每样东西的 `pos` / `target`，用 `{ fly }` 事件，见 `offer()`；这几个位置让光点落在画面中间（横向 46%–55% 的地方），不会被左上角诗的面板、字幕或右下角的按钮挡住，1440×900、1280×720、960×560 都查过）；点完一样，1.8 秒后（`NEXT_AFTER`）下一样出现；三样东西都会弹出一叠照片（`PAGES`，见 `sketchbook.js`，`openPages()`）：草图弹出几页真实的草图，打印机弹出两张贴在墙上的草图照片和钢笔、咖啡机、工作台三个 3D 扫描（穿插着，照片在前），显示器弹出陶艺角的两张照片；要等收起后再过 0.9 秒才出下一样。3D 打印机（`printer3d()`，参考开放式、热床前后移动的那种桌面打印机建的，没有品牌字和 logo；原来是一个黑立方体，正面装着线轴，像投影仪）：白色底座，正面一块小触摸屏；上面一块黑色热床；从正面看右边一根浅灰立柱，横梁从立柱往左伸到热床上方，梁上挂着银白的打印头（正面一个圆风扇，底下是喷嘴）；黑色送料管从立柱顶上弯成弧线接到打印头（几段短杆，每帧按打印头的位置排成一条曲线，`posePrinter()`）；CCA 青绿色的线轴挂在立柱外侧。点了它以后（`printAt`、`stepPrinter()`）不马上弹照片：诗句照常出来，镜头用 2.4 秒推近打印机（`SEE.printing`），触摸屏和喷嘴亮起来，热床上方一点暖光（`lights.print`）；6 秒里（`PRINT.secs`）打印头沿横梁左右走、热床前后滑、横梁跟着层高往上爬、线轴转，床上一层一层长出一台青绿色的小咖啡机（`espressoPrint()` / `growPrint()`，和打印机弹出的咖啡机草图对上：接水盘、机身、伸出来的顶、冲泡头、手柄、杯子、蒸汽管、压力表；正在打的那层发橙光）；打完后打印头停到立柱旁边、横梁抬起、热床往前送，再过 1 秒（`PRINT.pagesAfter`，由 `stepEvening()` 里的 `pagesAt` 计时）才弹出照片；打印期间 `pagesUp` 已经是 true，所以下一样东西和吊灯都要等照片收起。窗边柜台上的那台也是 `printer3d()`，但不会动。点完显示器后天照样黑下来，但吊灯的光点和镜头转过去要等照片收起（`pagesUp`）。每点一样时间就往夜里走一步（傍晚 → 蓝调时刻 → 夜晚），并显示一行字幕。天全黑以后吊灯上出现小点（镜头会转过去，但左下角不换提示文字，原来的 "It is dark…" 和 "Long past midnight" 已删掉），点亮它表示已经深夜（灯亮起时会闪几下），几秒后经过标题卡跳到 Main Gate。天花板下的钢架上原来挂着的黄色电线卷盘和黑色电线已经删掉，"Lamp & sign" 图层（`layers.hanging`）里只剩这盏吊灯和 EXIT 灯牌。这一幕没有人（走廊尽头原来站着的人和 "People" 图层已删掉）。视角有 Windows、Corridor、Overview、Plan（Aisle 视角和它的照片已删掉；Plan 正对地面往下看，窗户那一面在画面上方）。走廊对面那间工作室只剩贴便利贴的长展板（原来的桌子和办公椅已删掉，`buildOppositeStudio()` 里留了一个 `rand()` 占位，保证后面随机的东西样子不变）；走廊另一侧那间工作室的两张桌子和悬空的长展板也删掉了，只剩窗户和走廊边的储物柜。隔壁工作室（东边展板过去）的白桌子挪到靠窗的地方（中心约 x 7.7、z 4.9），斜放 14°，两把椅子一把拉开、一把半塞在桌下（坐垫前半在桌面下、夹在两条桌腿之间，椅背露在外面，不穿模），各转不同的角度。整套逻辑在文件末尾的 TIME 部分（`HOURS`、`useThing()`、`stepEvening()`）；每次进入场景都会回到傍晚（`enter()`）。
- `scenes/main_gate.js`：场景 3 · Main Gate。天色随着诗一步步亮起来，和工作室一步步变黑相反（文件里的 DAWN 部分：`HOURS` 四档——黎明前（蓝调时刻：深蓝天、冷灰蓝的天边）、曙光（清澈的蓝天，天边只泛一点淡金，冷的乳白晨雾）、天亮、清晨，`stepDawn()` 每出一句诗往前走一步，每步约 4.5 秒，太阳也从地平线附近升到原来的高度；最暗时 `mood.dark` 为 true；进场时回到黎明前，见 `startDawn()`。原来曙光那档用了鲑鱼粉的天边、粉紫的雾和偏橙的阳光，看起来像傍晚的晚霞，已改成从冷蓝到淡金再到白天，整个过程不用粉色和紫色）。小树和花坛里的草会轻轻晃动（`stir()`）；这一幕没有其他人，也没有旗子（People & flags 图层已删掉）。围栏上有一扇可以走出去的门。院子里有一个可以点击移动的小人（白斗篷、深蓝长袍），会绕开花坛等障碍物，障碍物用 `blocked()` 登记；点铺地随时都能走，但诗只由光点推进。这一节没有 `open`，五句诗由一个接一个的光点引出（文件里的 THE POEM'S LAST STANZA 部分，同一时间只有一个光点）：
  1. 小人头顶的光点（`userData.marker`，每帧跟着它移动）：出 6:05 "Morning came. The ravens had scattered. In the first light, I was a dove."（`dove`），然后地上出现第一个光点。
  2. 地上的光点 `SPOTS.letgo`（约 (7, 2)，小人起点前方、花坛东侧）：点它就出 6:10 "The scars would heal."，小人走过去；走到后出现下一个光点。这样看的人也知道地面可以点。
  3. `SPOTS.rising`（约 (7.5, −9)，木结构楼的楼角前）：小人走到后先停约 0.8 秒，右边的木结构楼（`buildTimber()`，整栋放在一个组里，原来藏在地面下）才开始升，用约 9 秒慢慢升到位，慢起慢停（`smoothstep`），开始升时出 6:15 "Behind me, something new was already rising."。开始升 3 秒后（升到约三分之一）下一个光点就亮，看的人可以一边看楼升，一边往校名那边走（`RISE = { wait, secs, offer }`、`stepTimber()`，由 `rising.wanted` 触发）。
  4. `SPOTS.name`（约 (−7, −9)，主楼玻璃上校名的正下方）：点它镜头用 2.4 秒转到看得见整张校名贴图的位置（`SEE.name`：从院子南端、靠门的那一侧斜着沿玻璃立面往北看，`pos [8, 6, -25]`、`target [-11, 4.6, -0.6]`；"CCA" 大字 logo 和整行校名都在诗的面板右边、小人也在画面里，1440×900 和 4:3 都查过。原来正对校名的视角只看得见校名，左边的 "CCA" logo 在画面外；正对立面时 logo 总在左边、会被诗的面板挡住，所以改成斜看；镜头位置也避开了已经升起的木结构楼），小人走过去；走到后玻璃上的 "CCA" 和 "California College of the Arts"（同一张贴图 `nameSheet`）用 2 秒淡出（`NAME.fade`），然后出 6:25 "The marks I left would fade, a little more each year."；2.6 秒后（`NAME.gateAfter`）镜头转向大门（`SEE.gate`），门口出现光点。从校名到大门镜头要掉头约 160°：原来和别的 fly 一样用 2.4 秒把"看向的点"从立面直线滑到大门，中途这个点从镜头旁边擦过，镜头会猛甩一下，用户说生硬突兀；现在这一段用 `{ fly }` 的 `dur`（5.5 秒）和 `turn`（`{ lift: 2, spin: -1 }`）：主程序的 `turnPlan()` / `turnStep()` 让镜头的朝向按水平角匀速转过去（俯仰角和距离也平滑过渡，正弦缓动，起止都慢），视线沿着刚才校名所在的玻璃立面扫向大门（往另一边转会对着平台的灰墙），同时镜头走弧线、中途抬高 2 米，像摇臂。其他 fly 不带 `turn`，照旧。
  5. 门口的光点（`GATE_DOT`）：点它（或点门、点围栏外的街道）小人走出门，走到门口时出 6:30 "The sun was up. It was time to go."。门口光点出现之前，点门和街道都没有反应（`gateOpen`）。
  地上的光点是不可见、点不到的空物体（`buildSpots()`，`action` 为 `dot:<名字>`），只有光点本身能点；小人走向光点途中如果被点去别处，光点会重新出现。时间按出现的先后取 `CLOCK`，门口那句固定 6:30。小人走出门后进入结局：场景先变成 wireframe，再从院子中间向外破碎散开，最后显示 "Goodbye, CCA."；点 "Walk back in"（`reset()`）后，碎掉的场景拼回来、回到 Low-poly 和 Courtyard 视角，但别的都保持小人走出校门时的样子：楼是升起的，校名已经淡出，天是清晨，小人站在开着的校门外面朝学校，不再有光点。诗已经结束，但小人还能走：点铺地，它先从门外穿过校门走进院子（`walker.outside`，见 `walkTo()`），再照常寻路走过去，走远后门自己关上；再点校门或围栏外的街道都没有反应（`reset()` 把 `gateOpen` 关掉）。想从头来要刷新页面，或从别的场景重新进入第三幕：`enter()` 会把小人放回起点、楼沉回地下、诗和天色都从头开始。左下角提示是 "Click the glowing dots · click the paving to walk · drag to orbit"；诗结束、点了 "Walk back in" 以后换成 "Click the paving to walk · drag to orbit"（结局设置里的 `ending.hint`，主程序的 `comeBack()` 用它换掉提示；从别的场景重新进入第三幕时恢复完整的提示）。鼠标在能走的铺地上时，地面上有一个跟着鼠标走的细线小圈（`showAim()`，`aimRing`；天暗时纸色，亮了以后墨色），落在点下去小人真正会走到的位置（花坛里会吸附到边上，和点击后的珊瑚色圈 `ring` 同一个位置）；墙、屋顶、围栏外、光点上、小人出门时都不显示。点击和小圈用同一个判断 `aimAt()`。
- `photos/`：网页上实际用到的参考照片，已经压缩过。
- `models/`：扫描模型，都是高斯泼溅：学生卡 `access_card.ply`（标准 3DGS 格式，带三阶球谐），打印机照片集里的钢笔 `pen.spz`、咖啡机 `coffee_machine.spz`、工作台 `desk.spz`（`.spz`，带三阶球谐）。
- 原始素材不在这个文件夹里：它们在 `../3d_reconstruction_test/Space Media/`，包括无人机视频、手机照片和视频，一共大约 650 MB。只用来参考，网页不会加载，所以复制 P4 时没有带过来。不要读整个视频，也不要往里加文件。

## 场景文件的约定

每个场景文件 `export default` 一个对象，包含这些内容：

- `title`、`card`：切换场景时显示的标题卡片，文字都从 `poem.js` 取。不写 `card`（也不写 `intro`）的场景，切换过来时只有一片白淡入淡出（白屏只停 0.4 秒，`BLANK_HOLD`）：现在三个场景都没有 `card`，各节的第一句（如 "In the cold studio, we were ravens…"）只出现在左上角的诗里。下面关于 `card.number` / `card.title` 的说明和 CSS 留着，以后哪一幕想恢复标题卡时用。`card.number` 是标题上方那行小字，写的是时刻和这一幕的阶段：Old Entrance 是 "Afternoon – Arrival & First Day"，ID Studio 是 "Night – The Middle Years"（大学的中段），Main Gate 是 "Morning – Leave & Graduation"。`card.line` 是这一节诗的第一句。场景标题卡上，`card.number`（时刻 – 阶段）是大字，`card.title`（地点）是下面一行小号大写、字距很宽的字（CSS 里 `#slate:not(.farewell)` 那两条）；结局卡不受影响。
- `layers: [{ key, label }]`：对应面板 Show 下面的复选框。物体建在 `layers.<key>` 里就能被这个复选框开关。要删掉一个选项，就把这一项和所有用到它的代码一起删掉。
- `views`：相机视角。带 `photo` 的视角会对准原照片的拍摄位置，`fov` 和 `aspect` 按相机参数设置。整个项目都不显示取景框：原来选中带 `photo` 的视角时，画面中间会出现一个细线框（`#frame`，框外蒙一层纸色，右上角写 "Model · IMG_xxxx"），已经整个删掉（HTML、CSS 和主程序里的代码都删了）。这些视角本身还在，点了照样飞过去；它们的 `fov` 仍按照片算（`photoFov()`），所以照片的范围在画面中间，四周多看到一点模型。面板 Display 的 Photo 模式保留：站在带照片的视角时把真实照片铺在画面中间（`#photo`，四周是纸色，右上角写 "Photo · IMG_xxxx"），这是看原始照片的唯一地方。
- `intro`（可选）：切换到这个场景时先显示哪个视角的照片，再淡出到模型（标题卡背景也用这张照片）。`start`：进入场景后镜头停在哪个视角，不写就停在 `intro`。不写 `intro` 的场景切换过来时不显示照片，直接停在 `start`，标题卡也没有背景照片：Old Entrance 就是这样（原来的 Drone 视角和它的无人机照片已删掉），它的视角是 Street（默认，从停车场两辆皮卡之间正对亮着的门）、Entrance（站在门口人行道上，对准手机照片 IMG_4594，Photo 模式显示这张照片）、Overview、Plan。Main Gate 也不再有 `intro`（它的 Drone 视角和无人机照片也已删掉，视角是 Courtyard、Garden、Walk、Overview、Plan），`start` 是 `walk`（站在院子里，左边是 CCA 的玻璃立面，前方是围栏和门，`pos: [4.8, 2.6, 22.5]`、`target: [-1.5, -0.5, -8]`；原来的视角太偏左，小人在画面右边缘，4:3 的屏幕上干脆在画面外。现在小人在 4:3、约 1.5:1、16:9 下都落在画面横向约 68%–75% 的地方）。
- `build()`：先调用 `reseed(n)`，再按顺序构建场景。场景自己建灯光。
- `mood`：这个场景的天气，交给 `atmosphere.js`（再由当前的画法去画，见下面"画法的约定"）。包括 `sky`（`top` / `horizon` / `ground` 三个颜色）、`fog`（`color`、`near`、`far`，以及 `ref`：这组雾是按相机离目标多远调的，拉远时雾会自动后退）、`grade`（`tint`、`saturation`、`grain`、`vignette`）和 `dark`（画面很暗时设为 true，页面上的散字会变成浅色）。场景可以在运行中改这个对象（工作室就是这样从傍晚变到夜里）。
- `ending` 里可以写 `hint`：点 "Walk back in" 回来后换上的左下角提示。
- 可选项：`ambience: { sound, layer }`（场景在屏幕上时播放的环境声；写了 `layer` 就只在这个图层打开时播放）；`hint`（左下角提示文字）；`enter()`（每次场景出现在屏幕上时调用）；`click(hit, ray, picked)`（点到的不是扫描物体时调用，`picked.action` 是点到的物体的 `userData.action`）；`hover(hit, ray, lit)`（鼠标移动或镜头移动时调用，参数和 `click()` 一样，`lit` 为 true 表示鼠标在亮着的光点上；鼠标离开画布、正在拖动、切换场景或结局时不带参数调用，表示什么都不要显示；现在只有 Main Gate 用它画地面小圈）；`update(camera, now)`（每帧调用）；`ending`（结局的镜头、消解中心和标题）；`reset()`（点 "Walk back in" 后调用；Main Gate 让小人可以从门外走回来，收起地面上的圈，其余保持结局前的样子）。
- `update()` 的返回值：`"leave"` 让主程序播放结局；也可以返回一个事件对象，一帧一个：`{ verse: "<key>", time, hold, then }`（念 `poem.js` 里这一节 `lines` 的某一句：显示在字幕里，同时加进左上角的诗；`time` 不写就用诗里的默认时间，工作室按点东西的先后给时间；`then(now)` 可选，这句真正出现时调用）、`{ caption: { time, line } }`（只显示字幕，不进诗）、`{ hint }`（换左下角提示）、`{ look: [x, y, z] }`（如果这个点不在画面里，镜头转过去）、`{ view: "<视角名>" }`（镜头用 2.4 秒飞到这个视角）、`{ fly: { pos, target, dur, turn } }`（镜头飞到场景自己给的位置，不属于面板上的任何视角；`dur` 默认 2.4 秒；要掉头的大转身加 `turn: { lift, spin }`，见 Main Gate 转向大门那段）、`{ to: "main" }`（经过标题卡跳到另一个场景），加上 `toward: [x, y, z]` 时镜头先往这个点推近（Old Entrance 进门就是这样）。
- 破碎散开效果在 `lowpoly.js` 的 `dissolvable()`、`shatterable()`、`dissolve` 里。每个三角形是一块碎片，由共用的着色器推动；`dissolve.amount` 从 0 变到 1。

用 `rand()` 的地方顺序很重要。在调用 `rand()` 的代码前面增加或删除东西，后面所有"随机"的树、车的样子都会跟着变。改动时要留意这一点。

## 画法（styles/）的约定

每个文件 `export default` 一个对象，里面是几段着色器代码（GLSL 字符串）和几个选项：

- `key`、`label`：内部名字和面板按钮上的字。新增一种画法时，写好文件，再加进 `atmosphere.js` 的 `STYLES` 列表，按钮会自动出现。
- `sky`：`vec3 sky(vec3 d)`，方向 `d` 上天空的颜色。天空是跟着相机走的穹顶，画在上面的东西（星星、漩涡、行星）固定在世界方向上。三个场景的默认视角大多只能看到地平线以上 20° 以内的天空，所以要让人看见的东西得放低。星星、行星的位置写在文件开头的表里，单位是度：方位角从 +x 方向量起，转向 +z 为正；正门 Courtyard 视角朝向约 -101°，工作室 Aisle 视角的尽头朝向 180°。
- `paint`（可选）：`vec4 paint(vec2 uv)`，把场景重新画一遍，每个 CSS 像素算一次。重的计算放这里。
- `field`（可选）：`vec4 field(vec2 uv)`，给 `paint` 预先算好的东西，只有四分之一大小。运行时 `tField` 里还是上一帧的结果，可以用来让它慢慢变化（星空的笔触方向就是这样稳住的，否则每一滴雨都会让笔触抖动）。
- `finish`：`vec3 finish(vec2 uv)`，最后一道，按屏幕的真实分辨率算：纸纹、画布、颗粒、压暗。没有 `paint` 的画法（Paper）直接从 `tSharp` 取场景。
- `shared`（可选）：上面几段都能用的代码，比如把场景颜色变成这种画法的颜色的 `tone()`。里面不要读贴图（它也会被编进天空的着色器）。
- `fog`（可选）：`{ near, far, color, strength }`，把场景的雾拉近（乘数）或染色。`dark`（可选）：true / false 时不管场景的 `mood.dark`，直接决定页面上的散字用浅色还是深色。
- 能用的贴图和数值写在 `atmosphere.js` 的 `UNIFORMS` 里，公共函数（`noise`、`fbm`、`hash3`、`RGB` 等）在 `COMMON` 里。流程是：场景 → `tSharp` → `tScene`（每个 CSS 像素一个值，顺便去掉坏像素）→ `tSoft`（模糊）→ `field` → `paint` → `finish` → 屏幕。
- 天空像素的 alpha 是 0，物体是 1。天空在 `sky()` 里已经是成品颜色，所以 `paint` 里只给物体调色：`mix(c, tone(c), alpha)`。
- 所有尺寸都用 CSS 像素（`uv * uSize`），这样 1 倍屏和 2 倍屏上笔触一样大。之前描边的"水印纹路"就是只在 2 倍屏上出现的，所以改完两种屏都要看。
- 写 GLSL 时容易踩的坑：着色器代码写在 JS 的模板字符串里，所以里面（包括注释）不能出现反引号和 `${`；`flat`、`patch`、`sample`、`half`、`input`、`output`、`filter` 等是保留字，不能当变量名；`smoothstep(a, b, x)` 要保证 a < b；采样位置如果逐像素乱跳（比如深海的颗粒），要用 `textureLod(…, 0.0)`，否则会取到模糊的小图；场景里偶尔有坏像素（NaN，线框模式下更多），`tScene` 已经去掉了，不要绕过它直接从 `tSharp` 做模糊。
- 线框模式（`uWire` 为 1）下每种画法也要能看清线：星空把线原样叠在画好的天空上，深海让线微微发光。

## 改完后的检查

1. 运行 `node --input-type=module --check < scenes/<文件>.js` 检查语法（`styles/` 里的文件、`atmosphere.js` 也一样）。不要用 `node --check <文件>`：这些文件是 ES 模块，那样写有的语法错误查不出来（遇到过）。
2. 在仓库根目录运行 `python3 -m http.server`，再用 Playwright（已经预装）打开页面。确认控制台没有报错，再截图看看改动对不对。WebGL 需要 `--use-gl=swiftshader --enable-unsafe-swiftshader` 这两个参数。
   - 无头浏览器里帧率很低，工作室入夜、小人走路都会比真实浏览器慢很多，要多等一会儿再截图。Paper 以外的画法更慢（Starry Night 大约一秒一帧）。
   - 如果本地服务器起不来（云端会话里可能被权限拦住），可以不开服务器：用 Playwright 的 `page.route` 把页面请求直接对应到磁盘上的文件。
   - 改了 `atmosphere.js` 或 `styles/` 之后，五种画法在三个场景里都要看一遍，`deviceScaleFactor` 为 1 和 2 各看一次，Wireframe 也要看。
   - Old Entrance 的截图里，左上面板正下方偶尔会出现一块纸色的矩形。那是无头浏览器的截图假象（那个位置只有画布，隐藏面板后就消失），不是页面的问题。
3. 确认没问题后提交，再 push 到 `main`。GitHub Pages 大约一两分钟后更新。

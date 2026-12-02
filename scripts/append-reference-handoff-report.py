from pathlib import Path
from copy import deepcopy
from docx import Document
from docx.shared import Inches
from PIL import Image
from lxml import etree
import hashlib, json

root=Path(__file__).resolve().parents[1]
workspace=root.parents[2]
shots=workspace/'output/playwright'
tmp=Path('D:/CodexData/HealthVerse/temp-artifacts/handoff-20261201');tmp.mkdir(parents=True,exist_ok=True)
base=Path('C:/Users/huawei/Downloads/HealthVerse_逐轮问题与改进记录_第67轮.docx')
dest=Path('C:/Users/huawei/Downloads/HealthVerse_逐轮问题与改进记录_第75轮_交接版.docx')
d=Document(base);old_nodes=[deepcopy(x) for x in list(d._element.body)[:-1]];cut=len(old_nodes)
def para(text):d.add_paragraph(text)
def page(title):
 p=d.add_paragraph(title,style='Heading 2');p.paragraph_format.page_break_before=True
def pic(file,caption):
 p=d.add_paragraph(caption,style='Caption');p.paragraph_format.keep_with_next=True
 p=d.add_paragraph();p.alignment=1;p.paragraph_format.first_line_indent=0;p.paragraph_format.line_spacing=1
 f=Path(file) if Path(file).is_absolute() else shots/file
 w,h=Image.open(f).size
 p.add_run().add_picture(str(f),width=Inches(min(4.5,2.45*w/h)))
def round_(n,title,before,method,after,next_,images):
 page(f'第{n}轮　{title}')
 para('发现的问题与修改之前　'+before)
 para('如何改进　'+method)
 for f,c in images:pic(f,c)
 para('修改之后　'+after)
 para('随后发现的问题　'+next_)

page('补记说明与当前项目入口')
para('本次保留原报告第67轮及之前的文字与图片，按问题补记之后的修改和回退。第68—75轮为本次归并编号，不代表每轮都已通过最终验收。历史测试沿用当时记录；本次未重新执行全部历史功能或模型训练。')
para('截至2026年12月1日，用户对最新版本的反馈是：“颜色差不多，但是3D的感觉不足！”因此，当前版本作为交接基线保留，立体质感仍是待完成问题。收到交接要求后停止界面修改。')
para('项目入口：http://localhost:8080/HealthVerse_Submission/public/index.jsp')
para('标准动作示范直达：http://localhost:8080/HealthVerse_Submission/public/index-clay.jsp#demonstration')
para('参考依据　最新参考包含暖白粉灰的表面、浅紫和浅蓝的家具、柔和投影、带厚度的卡片、球形小树和卡通青少年。当前网页仍不能视为该参考的等质量复现。')
pic('C:/Users/huawei/AppData/Local/Temp/codex-clipboard-45686f10-d8b8-42af-b32e-7bfe28f63c9c.png','参考图　用户提供的目标效果；本图不是当前网页截图。')

round_(68,'风格试作、回退与新版入口',
'参考网页风格的试作中，页面出现蓝绿色残留、场景发白，和用户要求不符。用户要求结构不变，并最终撤销该版。',
'保留原有功能结构，记录试作和回退；之后以用户指定的新入口和黏土风参考为准。当前不再沿用被否定的纸感版本。',
'当前默认入口进入clay版。旧版源码已另行保留，试作截图仅作为迭代过程，不代表当前效果。',
'换色后仍缺少参考的体积和材质，后续必须同时处理几何、光照和阴影。',
[('paper-after.png','过程中的问题　纸感试作出现偏色及场景发白，后来被用户要求撤销。'),('clay-volume-pass.png','后续版本　进入黏土风方向，但人物仍沿用旧外观。')])

round_(69,'从空工位到随机房间和全屏入口',
'四个互动模块缺少生活场景。最初只扩大内容区仍露出导航，场景选择卡也没有提供身临其境的进入过程。',
'加入卧室学习角、图书馆、教室三类三维房间，补充窗户、书架、书本、收纳和灯具。点击栏目自动随机选择，避免同栏目连续重复；进入时隐藏导航及顶栏，工具按需展开。',
'坐姿练习、判断挑战、动作示范和第一人称均有房间导入。原记录验证四个场景铺满测试窗口、退出恢复导航。',
'房间为人工设计模板，不是模型根据原视频生成；装饰物不自动参与家具操作和碰撞。早期导入约3.8秒，仍过短。',
[('full-room-intro.png','修改后阶段截图　随机房间开场，导航已隐藏；此时仍是旧蓝色主题。'),('full-room-tools.png','修改后阶段截图　全屏场景中按需展开工具。')])

round_(70,'延长导入并修复无法进入的问题',
'导入延长后，“准备好了”和“跳过导入”点击没有正确进入模块。章节按钮与外层容器共用标记，事件被误判成章节跳转。',
'章节按钮改用独立data-room-chapter。四段镜头共32秒，可暂停和回看；最终准备按钮结束导入。计时使用实际经过时间，避免低帧率拖长流程。',
'四个模块均逐一实点跳过和准备按钮，导入层消失并进入模块；暂停时计时保持，播放到32秒后等待用户点击。',
'按钮恢复不等于所有动画和全部姿态质量已验收，后续仍需完整流程回归。',
[('reference-journey-running.png','修改后　四章节长导入运行画面。'),('reference-journey-next.png','修改后　导入后段及进入操作；截图证明画面，按钮行为依据实际点击记录。')])

round_(71,'小精灵改名与彻底静音',
'新版主题仍使用“蓝蓝”和童声相关逻辑，与用户要求的改名、静音不一致；若把静音当作语音播放结束，还会错误触发自动继续。',
'名称统一为“小伴”。讲解保留文字和动画，语音接口返回muted，不创建音频播放或合成请求，也不返回ended。第一人称在导入层期间保持暂停。',
'连续进入模块期间记录的讲解音频请求为0。准备、跳过以及导入暂停逻辑保留；文字讲解仍通过显式操作继续。',
'所有活动最新角色下的完整动画尚未重新走完，不能把静音验证扩大为所有交互都通过。',
[('clay-volume-pass.png','修改前阶段截图　示范页仍显示“蓝蓝”。'),('reference-audit-demonstration.png','修改后　示范页显示“小伴”，保留讲解节点。')])

round_(72,'按参考取色、统一字体与表面层次',
'用户指出颜色不应凭估计，并要求每个JSP采用参考的颜色、字体和质感。只替换背景色仍显得平。',
'从参考图片采样并记录像素位置，形成reference-palette.json。统一主题和组件色，采用微软雅黑等无衬线字体；卡片加入亮边、内侧暗部、底部厚度及宽柔影。',
'公共入口检查得到一致字体和主题。采样主要颜色包括表面#F5ECEA、舞台#EDE5E8、浅蓝#D3DCEB、浅紫#DCD4EC和文字#41495C。真实视频不改色，三维受光会产生明暗变化。',
'用户认为颜色接近，但立体感仍不足。当前阴影叠加不等于达到参考的棚拍质感，卡片和场景的光照仍需协调。',
[('clay-volume-pass.png','修改前阶段截图　黏土风初版，层次和人物材质仍不足。'),('reference-audit-sense.png','修改后　视频分析页采用采样色与统一组件表面。')])

round_(73,'加入背景小树并调整分布',
'参考图中小树为场景提供尺度和空间层次，原背景缺少这一元素。初次添加后，部分树又落在标题附近。',
'建立独立三维小树层，使用球形树冠、短树干和地面阴影。按窗口尺寸安排位置，移除旧的重复树组，并将上缘树从标题附近移开。',
'背景中出现浅紫和灰绿色的小树，树为真实几何体，随背景渲染，不接收点击。',
'目前小树地面投影较简单，仍需在更多窗口尺寸下检查与标题、弹层的重叠；它们不是可交互环境物件。',
[('clay-volume-pass.png','修改前　背景以弧线装饰为主。'),('reference-audit-studio-loaded.png','修改后　顶部和边缘可见小树；练习页模型已载入。')])

round_(74,'人物外观、颈部衔接与三维光照',
'原写实人物与参考卡通少年差距较大，服装纹理杂、头身观感不协调。新头初版还出现颈部衔接不自然。',
'在原骨架上加入卡通头部，保留身体蒙皮和动作绑定；颈部改接父骨。平滑衣服、皮肤和裤子材质。示范场景调整主光、环境光、软阴影和脚底接触影，使用圆角桌椅。',
'人物外观已改变，各场景调用共享角色模块；截图可见新的头部、较统一的衣裤材质和带厚度的平台。',
'仍未达到参考：头部几何较简单，头身比例和材质融合不足，投影有偏硬现象。最新人物的所有动作及第一人称内部镜头尚未完整回归。本轮没有训练新人体生成模型，不能写成模型生成了参考角色。',
[('reference-character-reloaded.png','中间问题　新头初版的颈部和头身融合仍不自然。'),('reference-audit-demonstration.png','当前结果　调整头颈与材质后；用户仍指出3D感觉不足。')])

round_(75,'统一入口检查与保留版本交接',
'旧classic/paper直达入口可能绕开最新样式，且主题重新生成可能覆盖已修好的入口和静音功能。',
'八个可视JSP入口统一到clay，旧源文件保存在legacy-page-sources。增加功能和样式覆盖脚本；交接文档标明源码、部署目录、备份以及生成链。',
'八个入口HTTP均为200，统一主题且没有水平溢出；语音API无参数为400 JSON。示范、练习和判断场景有载入后截图；反思空记录页和第一人称入口页也检查了布局。脚本语法检查通过。',
'未完成完整生成链重跑及新角色全部动作回归。初次判断截图含转场叠帧，已排除并采用加载稳定后的截图。当前代码仅在本地和Tomcat部署，本轮没有git提交或推送。',
[('reference-judgment-verified.png','当前结果　判断挑战加载稳定后的实际画面。'),('reference-audit-reflection.png','当前结果　动作反思无记录状态的页面。')])

page('交接位置与下一轮起点')
para('主入口：http://localhost:8080/HealthVerse_Submission/public/index.jsp。此地址仅在运行当前Tomcat的电脑上可用。')
para('项目目录：C:/Users/huawei/Documents/Codex/2026-11-25/image-x20/outputs/HealthVerse_Submission/HealthVerse。当前代码以本地目录为准。')
para('交接文件：docs/NEXT-AGENT-20261201.md。下一位agent先阅读该文件；旧TEAM-HANDOFF的四栏描述已过时。当前实际为六个栏目。')
para('重点文件：public/index-clay.jsp、public/first-person-clay.jsp；assets/reference-system.css；assets/clay-js/reference-character.mjs、reference-trees.mjs、demonstration-scene.mjs、healthverse-spatial.js。')
para('部署目录：D:/apache-tomcat-9.0.115/apache-tomcat-9.0.115/webapps/HealthVerse_Submission。备份：D:/CodexBackups/HealthVerse-reference-style-20261201；入口功能备份为HealthVerse-entry-controls-silent-20261201。')
para('下一轮从用户明确未认可的问题开始：在保持颜色和页面结构的前提下，改善人物比例和细节、柔和投影、接触阴影和家具厚度。先核对示范页，再检查坐下、打字、读书、写字、起身和第一人称，不能只依据静态截图宣布完成。')
para('范围说明：本次新增记录只覆盖可核实的界面与交互改动，没有新的模型训练结果、准确率提升或全视频重建结论。已回退的风格尝试仍保留在迭代记录中，但不作为当前功能。')

d.save(dest)
saved=Document(dest)
assert len(saved.inline_shapes)>108
canon=lambda e:etree.tostring(e,method='c14n',exclusive=True)
assert all(canon(a)==canon(b) for a,b in zip(old_nodes,list(saved._element.body)[:cut]))
proof=Document(dest)
for x in list(proof._element.body)[:cut]:proof._element.body.remove(x)
proof.save(tmp/'新增记录核对.docx')
(tmp/'artifact.md').write_text('原报告：'+str(base)+'\nSHA256：'+hashlib.sha256(base.read_bytes()).hexdigest()+'\nA4，页边距1英寸；保留原Normal（12磅、1.5倍行距）、Heading 2（14磅）和Caption（10.5磅）样式。仅末尾追加；原正文节点逐个XML一致。图片居中、原比例，最大4.5英寸宽／2.45英寸高。\n',encoding='utf-8')
(tmp/'result.json').write_text(json.dumps({'output':str(dest),'old_paragraphs':len(Document(base).paragraphs),'new_paragraphs':len(saved.paragraphs),'pictures':len(saved.inline_shapes),'preserved_body_nodes':cut},ensure_ascii=False,indent=2),encoding='utf-8')
print(dest)

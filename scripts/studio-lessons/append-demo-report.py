from pathlib import Path
from docx import Document
from docx.shared import Inches
from copy import deepcopy
import json

root=Path(__file__).resolve().parents[2]
source=Path('C:/Users/huawei/Downloads/HealthVerse_逐轮问题与改进记录_第51轮.docx')
work=Path('D:/CodexData/HealthVerse/temp-artifacts/demo52/report')
work.mkdir(parents=True,exist_ok=True)
evidence=Path('D:/CodexData/HealthVerse/temp-artifacts/demo52/output/playwright')
doc=Document(source)
old_children=len(doc._element.body)-1

def para(text):doc.add_paragraph(text,style='Normal')
def picture(path,caption,width=5.7):
    p=doc.add_paragraph(caption,style='Caption');p.paragraph_format.keep_with_next=True
    p=doc.add_paragraph();p.paragraph_format.first_line_indent=0;p.paragraph_format.line_spacing=1;p.alignment=1
    p.add_run().add_picture(str(path),width=Inches(width))

doc.add_paragraph('第52轮　把静态参考扩展为可以停下来学习的动作示范',style='Heading 2').paragraph_format.page_break_before=True
para('发现的问题　只有姿势调整与判断，用户仍不清楚怎样从准备环境进入学习活动。单张正确姿势图片无法说明入座、放手、读写和起身之间的衔接。')
para('修改之前　缺少独立的完整动作示范入口，讲解与真实操作顺序没有串联。用户需要自行猜测怎样布置工作区，以及每个动作要观察什么。')
para('如何改进　新增标准动作示范，提供使用电脑、读书、写字、整理桌面、坐上椅子和起身休息六种选择。用连续三维教学动画连接动作阶段，在关键节点主动暂停并放大相应区域。蓝色立体小精灵出现后讲解，用户点击继续才推进；同时保留慢放、拖动时间轴和切换视角。')
para('修改之后　六条时间线完整播放通过检查，讲解节点分别为4、4、4、1、2、4个；暂停时人物时刻和文字均保持稳定。示范是人工编排的教学动画，不冒充从视频识别出的动作，也不代表用户实际姿势已经通过评估。')
picture(evidence/'guide-final53.png','修改后　小精灵在关键动作处暂停讲解，用户准备好再继续。')

doc.add_paragraph('第53轮　修正桌面空间关系与小精灵的讲解位置',style='Heading 2').paragraph_format.page_break_before=True
para('继续发现的问题　站立阶段出现腿部与键盘穿插，键盘、书本接近甚至超出桌面边沿。屏幕在透视画面中显得偏在一侧。讲解气泡固定在侧栏，未与小精灵嘴部连接；成人音色升调后的配音也不符合童声要求。')
para('如何改进　让桌面、键盘、书本和显示器使用同一个桌面坐标系，屏幕与键盘沿人物正前方中线对齐。保留键盘前侧9厘米、书本前侧约5.7厘米的模型边距；入座前保留工作区净空，坐稳后再靠近，起身前先移开。显示器底座放回桌面，并以支架高度承托屏幕。增加实际蒙皮腿部顶点与桌板的相交检查。')
para('修改之后　完整播放六类示范时，采样检查未发现腿部顶点进入桌板，双脚接触检查通过，键盘与书本均在桌面内部。检查覆盖当前六条编排轨迹，不代表对任意用户姿态的通用碰撞证明。默认视角恢复正侧前方，背面视角仅用于人工核对。')
picture(Path('C:/Users/huawei/AppData/Local/Temp/codex-clipboard-accb1cb6-5230-4ebe-abcc-069ec0785b97.png'),'修改前　用户发现站立时腿部穿过键盘。',3.5)
picture(evidence/'desk-final53.png','修改后　物品放入桌面范围，屏幕与键盘以身体中线对齐。',5.0)

doc.add_paragraph('第53轮续　让气泡从嘴边引出并替换成人变调配音',style='Heading 2').paragraph_format.page_break_before=True
para('如何改进　将气泡移进三维场景，把小精灵嘴部的世界坐标投影到页面，再动态更新气泡尖角。转动视角或切换教学部位时，连接点跟随嘴部，讲解持续到用户点击继续。气泡避开正在演示的手部区域，窄屏另外调整位置。')
manifest=json.loads((root/'src/main/webapp/assets/audio/fairy/manifest.json').read_text(encoding='utf-8'))
count=len(manifest['clips'])
if count>=13:
    para('声音改进　移除浏览器成人音色与升调回退。使用Qwen VoiceDesign生成虚构小精灵的童声参考，再在本地用Qwen3-TTS 0.6B生成同一音色的十二段讲解，另保留一段欢迎语。网页直接播放这些音频，原速播放，不做音调拉高。界面标明AI合成童声；没有采集或克隆真实儿童声音。')
else:
    para(f'声音进度　已移除成人变调回退并生成虚构童声参考，目前完成{count}段音频，全部节点仍在本地生成与校验中。未完成音频的节点保留文字，不假称已经完成。')
para('修改之后与后续观察　气泡尖角已随小精灵嘴部移动；讲解期间人物暂停，用户可以主动继续或重听。童声音色是否自然仍需结合实际试听反馈，后续只修改配音资源，不改变原有页面背景。')
picture(Path('C:/Users/huawei/AppData/Local/Temp/codex-clipboard-6e228e0e-d1b7-44f3-b320-deb4e640b3ef.png'),'修改前　气泡在独立侧栏，尖角没有连接小精灵。',2.4)
picture(evidence/'cue-hands-final.png','修改后　气泡从小精灵嘴边引出，关键手部仍可观察。',4.8)

doc.add_paragraph('第54轮　处理手部穿插并按活动区分姿势教学',style='Heading 2').paragraph_format.page_break_before=True
para('继续发现的问题　腿部避开桌板后，用户仍发现手指穿过书页，说明检查范围遗漏了掌面、手指和衣袖。另外，读书、写字和电脑任务重复使用相同提示，没有体现各自的姿势关系。')
para('如何改进　使用手掌、手指和前臂的实际蒙皮顶点检查桌面、键盘和书页接触。手先抬起，再越过桌沿，最后落下；修正手腕时保持掌面和笔尖方向。阅读时双手放在书架两侧桌面。')
para('教学区分　读书加入书架倾角与视线到书页的连线，观察头颈前伸；写字讲解扶纸、握笔、前臂支撑和身体靠近；电脑任务观察屏幕、头颈、键盘与肩臂。三项分别配置讲解和童声。倾角只是示范，不是统一标准。')
para('修改之后　六类动作完整播放通过，阅读手臂再次回归。手部穿插未超过3毫米模型检查阈值；新童声在网页中实际播放，重听不叠音，静音和离开页面均停止。')
picture(Path('C:/Users/huawei/AppData/Local/Temp/codex-clipboard-f7b66c67-41b4-4545-b17d-28d383d616fd.png'),'修改前　手指与书页发生穿插。',2.0)
picture(evidence/'reading-final54.png','修改后　读书采用书架与视线引导，双手放在两侧支撑面。',4.0)

final=work/'HealthVerse_逐轮问题与改进记录_第54轮.docx'
doc.save(final)
# A renderable excerpt keeps the exact source styles/section settings. The old
# report is unchanged; only the appended pages require a new layout review.
excerpt=Document(final)
for child in list(excerpt._element.body)[:old_children]:excerpt._element.body.remove(child)
if excerpt.paragraphs and not excerpt.paragraphs[0].text:
    excerpt._element.body.remove(excerpt.paragraphs[0]._element)
excerpt.save(work/'本轮增补校样.docx')
print(final)

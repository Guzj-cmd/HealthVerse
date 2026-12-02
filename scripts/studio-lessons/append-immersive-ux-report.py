from pathlib import Path
from docx import Document
from docx.shared import Inches
w=Path('D:/CodexData/HealthVerse/temp-artifacts/immersive-ux-before');base=Path('C:/Users/huawei/Downloads/HealthVerse_逐轮问题与改进记录_第65轮.docx')
d=Document(base);old=len(d._element.body)-1
p=d.add_paragraph('第66轮　第一人称操作简化',style='Heading 2');p.paragraph_format.page_break_before=True
d.add_paragraph('发现的问题与修改之前　用户反馈第一人称难以调整，多个操作框同时占据画面。原来常用对象藏在下拉框中，需要记住很多按键；点击工具还可能把视线转回前方。细调和撤销也不够直观。')
def pic(name,caption):
 p=d.add_paragraph(caption,style='Caption');p.paragraph_format.keep_with_next=True
 p=d.add_paragraph();p.alignment=1;p.paragraph_format.first_line_indent=0;p.paragraph_format.line_spacing=1;p.add_run().add_picture(str(w/name),width=Inches(4.5))
pic('before.png','修改前　展开的控制区与任务面板同时占据视野。')
d.add_paragraph('如何改进　任务、调整与视角合并为底部一条工具栏，默认收起，一次只展开一个面板。用户可直接点选物体，也可点选左右手、头颈和常用家具；方向按钮支持点按微调和长按连续移动。增加精细、慢速、常速与可见的撤销重做。')
d.add_paragraph('继续发现的问题　测试发现点击工具栏时，事件误匹配到场景祖先标签，导致视线复位；显示器的子部件也可能被错误归类为人体。已限制视角按钮的匹配范围，物品选择向父节点查找归属。连续细调读取真实关节状态，避免控件取整；撤销不再被工具点击开启的新事务阻挡。')
p=d.add_paragraph('第66轮　修改后与验证',style='Heading 2');p.paragraph_format.page_break_before=True
pic('minimal.png','修改后　默认仅显示底部工具栏和返回按钮，保留完整观察空间。')
pic('after.png','需要调整时　展开一处操作面板，拖动环视后收起。')
d.add_paragraph('修改之后　自动化浏览器验证了点选显示器、方向按钮、精细移动、长按后一次撤销、重做、椅子带动人体以及视线稳定。电脑、写作业、看书三个任务均使用页面鼠标按钮走通；窄屏布局与背景保护检查通过。此次改动为交互优化，未改变模型、任务判断阈值和原有页面背景。')
final=w/'HealthVerse_逐轮问题与改进记录_第66轮.docx';d.save(final)
proof=Document(final)
for child in list(proof._element.body)[:old]:proof._element.body.remove(child)
proof.save(w/'round66-proof.docx');print(final)

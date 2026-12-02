from pathlib import Path
from docx import Document
from docx.shared import Inches
w=Path('D:/CodexData/HealthVerse/temp-artifacts/immersive-avoid');d=Document('C:/Users/huawei/Downloads/HealthVerse_逐轮问题与改进记录_第66轮.docx');old=len(d._element.body)-1
p=d.add_paragraph('第67轮　操作面板避让与任务目标',style='Heading 2');p.paragraph_format.page_break_before=True
d.add_paragraph('发现的问题与修改之前　工具栏收起后虽然简洁，展开的操作面板仍居中覆盖手部和桌面，用户无法边调整边观察。任务说明藏在折叠区域内，用户也不知道当前具体要完成什么。')
def pic(name,caption):
 p=d.add_paragraph(caption,style='Caption');p.paragraph_format.keep_with_next=True
 p=d.add_paragraph();p.alignment=1;p.paragraph_format.first_line_indent=0;p.paragraph_format.line_spacing=1;p.add_run().add_picture(str(w/name),width=Inches(4.5))
pic('before.png','修改前　操作面板位于画面中央，占用关键操作区域。')
d.add_paragraph('如何改进　将更换对象、速度及高级关节设置折叠，常用面板保留移动方向和撤销操作。根据选中部位在屏幕上的位置，为手掌和前臂附近留出保护区域，再选择较少遮挡的画面边角。按住方向按钮时固定面板，避免操作过程中按钮跑开；窄屏和展开高级设置时限制高度并允许内部滚动。')
d.add_paragraph('目标提示　顶部常驻任务名、当前步骤和简短目标，用户无需打开任务面板即可知道下一步。电脑、写作业、看书采用各自的目标描述；完成环境整理后提示安放身体，进入执行阶段显示行数或页数进度，完成后提示选择下一项。检查步骤和执行动作按钮直接放在目标旁。')
p=d.add_paragraph('第67轮　修改后与验证',style='Heading 2');p.paragraph_format.page_break_before=True
pic('right-hand.png','修改后　选择右手时，面板放到左上方，手部与键盘可见；当前目标常驻顶部。')
pic('goal.png','默认画面　目标及检查按钮可见，其余工具保持折叠。')
d.add_paragraph('修改之后　通过真实浏览器操作验证左右手附近的面板避让、长按期间位置稳定、撤销、任务切换与目标更新，并检查390像素宽度的页面。电脑、写作业、看书均通过鼠标操作完成，目标随步骤和执行进度更新。原有背景检查通过。本轮未改变模型或任务判定标准；避让以选中部位及其周围保护区为依据，未宣称覆盖所有部位和所有视角。')
final=w/'HealthVerse_逐轮问题与改进记录_第67轮.docx';d.save(final);proof=Document(final)
for child in list(proof._element.body)[:old]:proof._element.body.remove(child)
proof.save(w/'round67-proof.docx')
print(final)

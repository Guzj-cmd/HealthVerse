from pathlib import Path
from docx import Document
from docx.shared import Inches
w=Path('D:/CodexData/HealthVerse/temp-artifacts/immersive1');base=Path('C:/Users/huawei/Downloads/HealthVerse_逐轮问题与改进记录_第62轮.docx')
d=Document(base);old=len(d._element.body)-1
p=d.add_paragraph('第63轮　回退个性化并去掉学习提醒',style='Heading 2');p.paragraph_format.page_break_before=True
d.add_paragraph('问题与回退　按用户要求撤回个性化扩展，移除“我的学习提醒”挂载。第61至62轮仅保留历史记录，不代表当前启用功能。')
d.add_paragraph('修改之后　保留回退备份，以原有背景、字体和常规栏目为基础新增独立体验。')
p=d.add_paragraph('第64轮　从旁观视角到主人公视角',style='Heading 2')
d.add_paragraph('发现的问题与修改之前　原有三维空间以外部观察为主，用户不能从人物的眼睛位置观察桌面和自己的身体，缺少身处场景中的感受。')
d.add_paragraph('如何改进　新增独立的“第一人称体验”左侧栏目，点击默认全屏。相机安装到人物双眼前方，拖动画面或方向键环视；返回栏目时退出全屏。体验使用独立场景状态，原坐姿练习和动作示范不混入第一人称入口。直接访问网址仍需点击一次入口，才能满足浏览器全屏要求。')
def pic(name,caption,width=4.5):
 p=d.add_paragraph(caption,style='Caption');p.paragraph_format.keep_with_next=True
 p=d.add_paragraph();p.alignment=1;p.paragraph_format.first_line_indent=0;p.paragraph_format.line_spacing=1;p.add_run().add_picture(str(w/name),width=Inches(width))
pic('original.png','修改前　原有第三人称动作示范。',3.2)
pic('desk-probe.png','修改后　主人公眼睛高度的桌面观察，能看到自己的双手和腿部。',3.2)
d.add_paragraph('修改之后　全屏进入退出、环视、页面切换恢复及窄屏布局已测试。本轮是桌面浏览器第一人称体验，未实现头显的双目 WebXR 渲染。')
p=d.add_paragraph('第65轮　身体与环境协同的任务体验',style='Heading 2');p.paragraph_format.page_break_before=True
d.add_paragraph('继续发现的问题　仅切换相机不能形成完整的学习交互。身体、环境与任务若各自判断，可能出现手已经靠近键盘却仍被距离条件判错的问题。')
d.add_paragraph('如何改进　加入电脑、写作业、看书三个任务，按整理环境、安放身体、执行任务逐步推进。键盘可选择49个关节，按住连续微调；身体与环境在同一面板切换。椅子移动带动人物，桌面、显示器和书本可调整；书本受桌面范围限制，阅读书架提供倾角支撑。撤销保留一次按住按键形成的完整操作。')
d.add_paragraph('判定改进　环境位置与手部到达分别检查。阅读关注书架倾角和观看距离；写作业关注纸面位置与双手靠近书写区；电脑任务关注显示器相对高度及双手与键盘关系。出现明显偏转、支撑问题或碰撞阻挡时，小精灵显示简短提示和可展开说明；完成后给予祝贺。沿用已有语音通道，新文本需本机语音服务准备。')
pic('writing-adjusted.png','修改后　通过真实键盘输入调整双手和作业本的位置。',4.2)
d.add_paragraph('修改之后　三个任务均由自动化浏览器通过页面按键操作走通。测试覆盖身体关节、桌椅移动、书本倾角、撤销恢复、错误提示、任务完成和原栏目入口隔离。碰撞检查及关节范围沿用现有三维模型；本轮没有重新训练模型，任务条件属于虚拟教学场景判定，不能据此声称验证真实健康效果。')
p=d.add_paragraph('第65轮　交互反馈检查',style='Heading 2');p.paragraph_format.page_break_before=True
pic('task-explain.png','调整前　阅读任务未满足时，小精灵解释应先调整书页位置。',4.6)
pic('task-complete.png','调整后　完成阅读任务，出现完成反馈。',4.6)
d.add_paragraph('后续核对重点　任务执行目前使用输入行、作业行和翻页状态作为可见反馈；尚未实现完整的逐指打字或真实握笔书写动画。长时间体验的舒适性、更多体型和设备兼容性仍需后续用户测试。')
final=w/'HealthVerse_逐轮问题与改进记录_第65轮.docx';d.save(final)
proof=Document(final)
for child in list(proof._element.body)[:old]:proof._element.body.remove(child)
proof.save(w/'本轮增补校样.docx')
print(final)
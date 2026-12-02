from pathlib import Path
from docx import Document
from docx.shared import Inches
root=Path('outputs/HealthVerse_Submission/HealthVerse')
work=Path('D:/CodexData/HealthVerse/temp-artifacts/fairy57/report');work.mkdir(parents=True,exist_ok=True)
e=work.parent
source=Path('C:/Users/huawei/Downloads/HealthVerse_逐轮问题与改进记录_第54轮.docx')
doc=Document(source);old=len(doc._element.body)-1

def p(t):doc.add_paragraph(t,style='Normal')
def h(t):doc.add_paragraph(t,style='Heading 2').paragraph_format.page_break_before=True
def pic(path,caption,width):
 q=doc.add_paragraph(caption,style='Caption');q.paragraph_format.keep_with_next=True
 q=doc.add_paragraph();q.paragraph_format.first_line_indent=0;q.paragraph_format.line_spacing=1;q.alignment=1;q.add_run().add_picture(str(path),width=Inches(width))
h('第55轮　统一讲解形象并纠正重复配音')
p('发现的问题　动作练习、反思和判断挑战采用不同的讲解形式。统一小精灵之后，初版仍按反馈类别播放固定语句，导致不同问题听到相同台词；反思页还同时出现画面内和画面外的讲解。')
p('如何改进　各页共用同一个立体蓝蓝模型。反思只在视频的观察节点出现，暂停后等待用户继续；移除重复的下方老师。配音按当前文本匹配，未缓存的内容交给本机童声模型生成，按完整文本缓存，不再使用类别固定话术代替具体内容。')
p('修改之后　提示保留到用户操作；相同文本可重听缓存，不同文本分别生成。网页已验证缓存童声实际播放及停止；首次生成仍受本机 CPU 速度影响，需要等待，界面保留准备状态，不能视为即时语音。')
pic(Path('C:/Users/huawei/AppData/Local/Temp/codex-clipboard-ed20a735-ac5d-4ba6-85e6-1d7b85aaa34e.png'),'修改前　小精灵外还有一层蓝框，气泡狭窄且信息重复。',1.9)
pic(e/'reflection-video.png','修改后　画面内只保留一位蓝蓝，直接点出当前观察问题。',5.7)
h('第56轮　缩减任务区并把讲解移进场景')
p('继续发现的问题　练习页顶部使用大段任务描述和大气泡，占据过多空间；判断页的小精灵出现在侧栏，讲解与观察对象分离。字号层级不清晰，使主要操作和补充信息难以区分。')
p('如何改进　顶部只保留关卡标题、选择器、步数与讲任务入口。练习反馈、判断题讲解和桌面任务提示放在各自场景内部，统一蓝白气泡；保留页面原有背景与字体。主要文字采用较大字号，配音设置和说明改为按需展开。')
pic(Path('C:/Users/huawei/AppData/Local/Temp/codex-clipboard-44333114-988f-4658-9fc3-834f901d33da.png'),'修改前　任务区占用过高，实际练习画面被推到下方。',5.7)
pic(e/'compact-header.png','修改后　任务区缩为紧凑标题栏，详细任务通过场景内蓝蓝查看。',5.7)
p('修改之后　桌面与窄屏页面已检查。反馈仍保留正确、错误、超出步数和通关状态；撤销是恢复历史，不算一次成功。圈画与气泡的位置检查在下一轮进一步处理。')
h('第57轮　简短问题提示与按需补充说明')
p('继续发现的问题　讲解内容过长，气泡可能挡住正在分析的部位。用户要求气泡先点出问题，细节另作补充，同时将需要关注的身体部位圈出。')
p('如何改进　反思气泡默认仅显示问题名称、补充说明入口和操作按钮。展开后才显示原因、调整建议与配音设置。圈画依据当前可见关键点或三维部位投影定位；气泡在候选位置中避让目标区域，并根据空余空间调整宽度。连续引线保留。')
pic(e/'reflection-video.png','修改后　默认只显示“躯干向左偏”，圈画区域保持可见。',5.7)
pic(e/'reflection-details.png','展开补充说明　用户准备好后再阅读原因与建议，视频仍然暂停。',5.7)
p('验证与边界　已检查默认和展开状态下目标区域无遮挡、提示持续、继续播放到下一观察节点再暂停，以及原片与练习的返回流程。检查覆盖示例与当前视窗，不代表任意视频和尺寸都不会发生遮挡。原始全局背景校验通过。')
final=work/'HealthVerse_逐轮问题与改进记录_第57轮.docx';doc.save(final)
x=Document(final)
for child in list(x._element.body)[:old]:x._element.body.remove(child)
x.save(work/'本轮增补校样.docx')
print(final)

from pathlib import Path
from docx import Document
from docx.shared import Inches
work=Path('D:/CodexData/HealthVerse/temp-artifacts/fairy59/report');work.mkdir(parents=True,exist_ok=True)
e=work.parent;doc=Document('C:/Users/huawei/Downloads/HealthVerse_逐轮问题与改进记录_第57轮.docx');old=len(doc._element.body)-1

def p(t):doc.add_paragraph(t,style='Normal')
def h(t):doc.add_paragraph(t,style='Heading 2').paragraph_format.page_break_before=True
def pic(path,caption,w):
 q=doc.add_paragraph(caption,style='Caption');q.paragraph_format.keep_with_next=True
 q=doc.add_paragraph();q.alignment=1;q.paragraph_format.first_line_indent=0;q.paragraph_format.line_spacing=1;q.add_run().add_picture(str(path),width=Inches(w))
h('第58轮　纠正字号层级和窄长反馈卡片')
p('继续发现的问题　上一轮扩大了中央气泡的文字，却遗漏侧边的部位选择和调整按钮。避让逻辑又把卡片压得过窄，通关标题逐字换行，形成很长的滚动条。此前只检查气泡能否显示，没有充分覆盖通关状态和实际窄屏布局。')
p('如何改进　中央正文恢复为15像素、标题18至20像素；侧边部位和调整按钮改为16像素，主要提交按钮为17像素。反馈卡不再为避让无限缩窄，窄屏把精灵放到气泡上方，保留正文宽度；同时限制卡片在可见窗口内。')
pic(Path('C:/Users/huawei/AppData/Local/Temp/codex-clipboard-cc9c9bc9-bac5-4ff2-b1fc-204bcce99afd.png'),'修改前　用户截图中的通关卡片被挤成长条。',1.1)
pic(e/'complete.png','修改后　通关组件测试中标题正常换行，操作按钮可见；此图用于布局检查，不是用户真实通关记录。',4.7)
p('修改之后　实测侧栏字号已变大，中央气泡回到较小字号；桌面和窄屏通关组件分别检查宽度、高度及屏幕边界。保留原有背景与字体。')
h('第59轮　暂停聚焦和完整语音讲解')
p('继续发现的问题　小精灵的气泡可能遮住人体，用户要在说明和场景之间来回寻找重点。简化可见文字后，语音也跟着变短，不能充分解释原因。')
p('如何改进　判断场景保持人物清晰并柔化周围环境，反思和调整反馈突出当前观察部位。圈画仍表示讲解位置，卡片放到空白处。短文字与完整语音分开，语音讲原因、观察方法和建议；详细文字仍可从补充说明展开。')
pic(Path('C:/Users/huawei/AppData/Local/Temp/codex-clipboard-0757da05-08f8-44c3-8b9f-2b7b88a3f643.png'),'修改前　题目卡片位于人体前方，遮挡观察对象。',2.5)
pic(e/'question-focus.png','修改后　人物保留清晰，周围柔化，简短提示移到空白处。',3.5)
p('修改之后　暂停聚焦、继续恢复、缓存童声结束退场及字号布局检查通过。语音内容长于屏幕短提示；新文本仍需本机生成，无音频时可主动继续。聚焦采用屏幕空间区域，不是逐像素人物分割。')
final=work/'HealthVerse_逐轮问题与改进记录_第59轮.docx';doc.save(final)
x=Document(final)
for child in list(x._element.body)[:old]:x._element.body.remove(child)
x.save(work/'本轮增补校样.docx')
print('saved report')

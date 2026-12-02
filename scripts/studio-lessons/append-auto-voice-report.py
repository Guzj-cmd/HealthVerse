from pathlib import Path
from docx import Document
from docx.shared import Inches
work=Path('D:/CodexData/HealthVerse/temp-artifacts/fairy61');work.mkdir(parents=True,exist_ok=True)
doc=Document('D:/CodexData/HealthVerse/temp-artifacts/fairy59/report/HealthVerse_逐轮问题与改进记录_第59轮.docx');old=len(doc._element.body)-1
doc.add_paragraph('第60轮　小精灵出现后自动讲解',style='Heading 2').paragraph_format.page_break_before=True
doc.add_paragraph('继续发现的问题　讲解界面仍有童声开关和手动播放入口，旧的静音记录会阻止自动发声。不同页面各自播放音频，异步准备完成后还可能遇到浏览器的自动播放限制。用户需要的是小精灵出现即进入讲解，而不是再选择语音。')
doc.add_paragraph('如何改进　统一真实童声音频播放通道，去掉童声选择和手动播放入口；在正常导航、播放或调整操作中启用音频通道。关键节点自动请求对应的完整讲解，提前准备可预知内容；关闭或切换节点会取消旧音频，讲完后精灵和提示一起退场。')
def pic(path,caption,width):
 p=doc.add_paragraph(caption,style='Caption');p.paragraph_format.keep_with_next=True
 p=doc.add_paragraph();p.alignment=1;p.paragraph_format.first_line_indent=0;p.paragraph_format.line_spacing=1;p.add_run().add_picture(str(path),width=Inches(width))
pic(Path('C:/Users/huawei/AppData/Local/Temp/codex-clipboard-19662e15-ce3c-4451-bf7c-e7896e6b9bb1.png'),'修改前　用户截图中仍要求选择童声或点击听讲。',2.3)
pic(work/'automatic-child-voice.png','修改后　组件实测自动播放真实缓存童声，无语音选择按钮；此图用于播放流程检查。',4.1)
doc.add_paragraph('修改之后　旧静音记录存在时，缓存童声仍能自动播放；自然结束关闭卡片、取消后不再迟到发声、标准动作节点自动发声均通过检查。新文本首次仍需本机合成，准备完成会自动播放；直接打开页面且尚无任何操作时，仍受浏览器音频策略限制。背景文件核对未变化。')
final=work/'HealthVerse_逐轮问题与改进记录_第60轮.docx';doc.save(final)
proof=Document(final)
for child in list(proof._element.body)[:old]:proof._element.body.remove(child)
proof.save(work/'本轮增补校样.docx')

"""Recreate the original fixed-layout template with python-pptx 1.0.2 (MIT)."""
from pathlib import Path
from io import BytesIO
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from PIL import Image, ImageDraw
root = Path(__file__).parent
prs = Presentation(); prs.slide_width=Inches(12); prs.slide_height=Inches(6.75)
prs.core_properties.keywords='nooki-fixed-deck-v1'
prs.core_properties.title='A small presentation'; prs.core_properties.author='Nooki example'
def text(slide,name,value,x,y,w,h,size,color='173D38'):
 shape=slide.shapes.add_textbox(Inches(x),Inches(y),Inches(w),Inches(h)); shape.name=name
 p=shape.text_frame.paragraphs[0]; p.text=value; p.font.size=Pt(size); p.font.name='Arial'; p.font.color.rgb=RGBColor.from_string(color)
 shape.text_frame.word_wrap=True
 return shape
cover=prs.slides.add_slide(prs.slide_layouts[6]); cover.background.fill.solid(); cover.background.fill.fore_color.rgb=RGBColor.from_string('F5F4EE')
text(cover,'deck.title','A small presentation',.8,1.8,10.3,1.5,32)
text(cover,'deck.subtitle','A clear idea, ready to share.',.8,3.7,10.3,1.1,24,'597069')
text(cover,'label','01 / NOOKI',.8,.65,5,.5,13)
body=prs.slides.add_slide(prs.slide_layouts[6]); body.background.fill.solid(); body.background.fill.fore_color.rgb=RGBColor.from_string('F5F4EE')
text(body,'deck.heading','What matters',.8,.7,10.3,.9,28)
for n,value in enumerate(['A useful starting point','One concrete example','A clear next step']): text(body,f'deck.point{n+1}',value,.8,2+n*1.1,6.5,.9,22)
# Original geometric illustration, embedded in the template and every generated PPTX.
im=Image.new('RGB',(480,480),'#F5F4EE');draw=ImageDraw.Draw(im)
for box,color in [((30,240,150,440),'#93B8AA'),((180,140,300,440),'#427C6A'),((330,40,450,440),'#173D38')]:draw.rounded_rectangle(box,20,fill=color)
buf=BytesIO();im.save(buf,format='PNG');buf.seek(0);body.shapes.add_picture(buf,Inches(8.2),Inches(2),width=Inches(3))
prs.save(root/'assets/template.pptx')

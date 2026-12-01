import sys,glob,os
from PIL import Image
d,out=sys.argv[1],sys.argv[2]; cols=int(sys.argv[3]) if len(sys.argv)>3 else 10
fs=sorted(glob.glob(d+'/s_*.jpg'),key=lambda f:float(os.path.basename(f)[2:-4]))
w=240; ims=[Image.open(f).resize((w,int(w*16/9))) for f in fs]; h=ims[0].height
rows=(len(ims)+cols-1)//cols; S=Image.new('RGB',(w*cols,h*rows))
for i,im in enumerate(ims): S.paste(im,((i%cols)*w,(i//cols)*h))
S.save(out,quality=88); print([os.path.basename(f)[2:-4] for f in fs])

'use strict'
// One 4x4 atlas. Each cell has a square badge and a wide nameplate below.
// Insets leave dark gutters between mip levels. No per-object texture binds.
const markTiles=new Map()
function makeMarkAtlas(){
 const texture=gl.createTexture()
 gl.activeTexture(gl.TEXTURE2)
 gl.bindTexture(gl.TEXTURE_2D,texture)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([15,29,49,255]))
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.activeTexture(gl.TEXTURE0)
 const cells=Object.entries(hullMarks).map(([key,[name,art]],i)=>{
  const x=i%4*256,y=Math.floor(i/4)*256
  markTiles.set(key,[x,y])
  const lines=key==='snoring'?['The Snoring','Company']:[name]
  const inset=key==='vesla'||key==='whyai'?24:key==='snoring'?12:0
  const text=lines.map((line,j)=>{
   const size=lines.length===2?24:Math.min(41,303/line.length)
   const baseline=lines.length===2?216+23*j:220+size*.35
   return `<text x="69" y="${baseline}" font-size="${size}">${line}</text>`
  }).join('')
  return `<g transform="translate(${x} ${y})">
    <g fill="none" transform="translate(48 12) scale(2.5)">${art}</g>
    <g transform="translate(${inset} 0)">
     <g fill="none" transform="translate(12 194) scale(.8)">${art}</g>
     <g fill="#fff6e6" font-family="Arial,sans-serif" font-weight="bold">${text}</g>
    </g>
   </g>`
 })
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="100%" height="100%" fill="#0f1d31"/>${cells.join('')}</svg>`
 const image=new Image()
 image.onload=()=>{
  if(gl.isContextLost()||!gl.isTexture(texture))return
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.activeTexture(gl.TEXTURE0)
  dirty=true
 }
 image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}

// Width, height and curvature radius use the same units as parts(). Color
// channels carry UVs only on material 4, so animation, shadows and the static
// mesh cache can all keep using the normal ten-float vertex format.
function paintMark(key,center,right,up,width,height=width,radius=0){
 if(makingIcon)return
 const [x,y]=markTiles.get(key)
 const wide=width>height*2
 const outward=cross(right,up),steps=radius?Math.ceil(width/radius*10):1
 function edge(u){
  const d=(u-.5)*width
  const angle=radius?d/radius:0
  const normal=add(mul(outward,cos(angle)),mul(right,sin(angle)))
  const p=radius?add(center,mul(sub(normal,outward),radius*.001)):add(center,mul(right,d*.001))
  const v=(top)=>[add(p,mul(up,(top?.5:-.5)*height*.001)),normal,
   [(x+(wide?6+244*u:40+176*u))/1024,(y+(wide?(top?189:250):(top?4:180)))/1024,0],4]
  return [v(false),v(true)]
 }
 let [a,b]=edge(0)
 for(let i=1;i<=steps;i++){
  const [c,d]=edge(i/steps)
  vertex(...a);vertex(...c);vertex(...d)
  vertex(...a);vertex(...d);vertex(...b)
  a=c;b=d
 }
}

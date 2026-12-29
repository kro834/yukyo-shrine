/** The launcher always serves an ASCII IPv4 address. One 25×25 QR symbol (version 2-L, mask 0)
 * fits even the longest of them and keeps the home network address off external services. */
export function joinCode(address){
 if(!/^http:\/\/(?:\d{1,3}\.){3}\d{1,3}:4173\/$/.test(address))return null;
 const n=25,grid=Array.from({length:n},()=>Array(n).fill(null));
 const put=(x,y,on)=>{if(x>=0&&x<n&&y>=0&&y<n)grid[y][x]=Boolean(on);};
 const square=(cx,cy,r,white)=>{
  for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
   const d=Math.max(Math.abs(x),Math.abs(y));put(cx+x,cy+y,d!==white&&d!==4);
  }
 };
 for(let i=8;i<=16;i++){put(i,6,i%2===0);put(6,i,i%2===0);}
 square(3,3,4,2);square(21,3,4,2);square(3,21,4,2);square(18,18,2,1);
 // Both copies of the fixed format word, including the timing gaps.
 for(let i=0;i<15;i++){
  const bit=0x77c4&(1<<i);
  if(i<8)put(8,i<6?i:i+1,bit);else put(i===8?7:14-i,8,bit);
  if(i<8)put(24-i,8,bit);else put(8,10+i,bit);
 }
 put(8,17,true);

 // Byte mode, eight length bits, four terminator bits, alternating pad bytes. One block of 34 + 10 codewords.
 const bits='0100'+address.length.toString(2).padStart(8,'0')+
  Array.from(address,c=>c.charCodeAt(0).toString(2).padStart(8,'0')).join('')+'0000';
 const words=[];
 for(let j=0;j<bits.length;j+=8)words.push(parseInt(bits.slice(j,j+8),2));
 for(let pad=0;words.length<34;pad++)words.push(pad%2?0x11:0xec);
 const product=(a,b)=>{
  let v=0;
  for(;b;b>>=1){if(b&1)v^=a;a=(a<<1)^(a&128?0x11d:0);}
  return v;
 };
 // Degree-ten Reed–Solomon generator without its leading coefficient.
 const factors=[216,194,159,111,199,94,95,113,157,193],check=new Uint8Array(10);
 for(const word of words){
  const top=word^check[0];
  for(let i=0;i<10;i++)check[i]=(check[i+1]??0)^product(top,factors[i]);
 }
 words.push(...check);
 let at=0,up=true;
 for(let x=24;x>0;x-=2){
  if(x===6)x--;
  for(let row=0;row<n;row++){
   const y=up?n-1-row:row;
   for(const col of [x,x-1])if(grid[y][col]===null){
    const bit=(words[at>>3]>>(7-at%8))&1;at++;
    put(col,y,bit^((col+y+1)&1));
   }
  }
  up=!up;
 }
 return grid;
}

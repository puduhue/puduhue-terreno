/* v302: lectura de la tira de antibiótico (punto B6 de Ordeña). tiraLeer recibe la imagen recortada al marco (300×1136, RGBA) y devuelve el
   resultado; no usa la pantalla ni la red, así que funciona sin señal.
   Kits: Twinsensor (mango verde): T, control, B. Trisensor (mango azul): control, T, S, B. Una línea de prueba igual o más fuerte que la de
   control es negativa; más débil o ausente, positiva; sin línea de control la tira no vale. */
const TIRA_W=300,TIRA_H=1136;
const TIRA_KIT={twin:{nom:"Twinsensor",ini:.155,fin:.287,X:{T:0,C:.5,B:1},L:{T:.155,C:.220,B:.287}},tri:{nom:"Trisensor",ini:.135,fin:.316,X:{C:-.723,T:0,S:.491,B:1},L:{C:.135,T:.210,S:.263,B:.316}}}; /* distancia desde el fin del mango, en largos de tira */;
const TIRA_PAD=.375; /* del fin del mango a la almohadilla */
const TIRA_NOM={C:"Control",T:"Tetraciclinas",S:"Sulfas",B:"Betalactámicos"};
const TIRA_MIN=.03,TIRA_MIN2=.014; /* altura mínima de una línea (logaritmo de rojo/verde) */
const TIRA_TEN=.05,TIRA_NEGT=2.2; /* control muy tenue: ahí la línea de prueba tiene que ser bastante más fuerte para decir «negativa» */
const TIRA_NEG=1.3,TIRA_POS=.85,TIRA_DIF=.01; /* línea de prueba / control: entre las dos (o con muy poca diferencia), no se decide */
function tiraLeer(px,op){op=op||{};const W=TIRA_W,H=TIRA_H,F=4,w=W/F,h=H/F,n=w*h;
  /* 1. imagen chica, en logaritmos (así la luz y el balance de color de la foto casi no influyen): color del mango, rosado y claridad */
  const osc=new Float32Array(n),ros=new Float32Array(n),lum=new Float32Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,g=0,b=0;for(let j=0;j<F;j++)for(let i=0;i<F;i++){const p=((y*F+j)*W+x*F+i)*4;r+=px[p];g+=px[p+1];b+=px[p+2]}
    r=r/16+8;g=g/16+8;b=b/16+8;const i=y*w+x;osc[i]=Math.log(Math.max(g,b)/r);ros[i]=Math.log(r/g);lum[i]=Math.log((r+g+b)/3)}
  const acum=A=>{const P=new Float32Array((w+1)*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)P[y*(w+1)+x+1]=P[y*(w+1)+x]+A[y*w+x];return P};
  const Po=acum(osc),Pr=acum(ros),Pl=acum(lum);
  const caja=(P,y,a,b)=>{a=a<0?0:a>w?w:Math.round(a);b=b<0?0:b>w?w:Math.round(b);return b>a?(P[y*(w+1)+b]-P[y*(w+1)+a])/(b-a):0};
  /* 2. ubicar la tira: centro arriba y abajo, dónde empieza, su largo y para qué lado está. La membrana (la parte clara) es la referencia:
     el mango es más oscuro y verde o azul, la almohadilla es más rosada, y a los lados está el fondo */
  const TM=[.05,.09,.13,.17,.33,.37,.41],TB=[.49,.53,.57,.61,.65,.69,.73,.77],TA=[.84,.87,.90,.93,.96],cl=(v,a,b)=>v<a?a:v>b?b:v,buf=new Float32Array(8);
  const punt=(ca,cb,y0,L,rev)=>{const hw=L*.029,yde=t=>Math.round(y0+(rev?1-t:t)*L),cen=y=>ca+(cb-ca)*(y/h);
    let bo=0,br=0,bL=0,bs=0,k=0;for(const t of TB){const y=yde(t);if(y<0||y>=h)return -9;const c=cen(y),l=caja(Pl,y,c-hw,c+hw);bo+=caja(Po,y,c-hw,c+hw);br+=caja(Pr,y,c-hw,c+hw);bL+=l;buf[k++]=l;
      const l1=caja(Pl,y,c-hw*2.7,c-hw*1.5),l2=caja(Pl,y,c+hw*1.5,c+hw*2.7);bs+=cl(Math.min(Math.abs(l-l1),Math.abs(l-l2)),0,.3)}
    bo/=k;br/=k;bL/=k;bs/=k;let v=0;for(let i=0;i<k;i++)v+=Math.abs(buf[i]-bL);v/=k;
    let mo=0,mc=0,nm=0;for(const t of TM){const y=yde(t);if(y<0||y>=h)continue;const c=cen(y),o=caja(Po,y,c-hw,c+hw),l=caja(Pl,y,c-hw,c+hw);mo+=.6*cl(o-bo,-.3,.8)+.4*cl(bL-l,-.3,1);
      const d1=Math.abs(o-caja(Po,y,c-hw*2.7,c-hw*1.5))+Math.abs(l-caja(Pl,y,c-hw*2.7,c-hw*1.5)),d2=Math.abs(o-caja(Po,y,c+hw*1.5,c+hw*2.7))+Math.abs(l-caja(Pl,y,c+hw*1.5,c+hw*2.7));mc+=cl(Math.min(d1,d2),0,.8);nm++}
    if(nm<5)return -9;
    let pa=0,ps=0,np=0;for(const t of TA){const y=yde(t);if(y<0||y>=h)continue;const c=cen(y),r=caja(Pr,y,c-hw,c+hw),l=caja(Pl,y,c-hw,c+hw);pa+=cl(r-br,-.1,.3);
      const d=(a,b)=>Math.abs(r-caja(Pr,y,a,b))+.5*Math.abs(l-caja(Pl,y,a,b));ps+=cl(Math.min(d(c-hw*2.7,c-hw*1.5),d(c+hw*1.5,c+hw*2.7)),0,.35);np++}
    if(np<4)return -9;
    /* los bordes: fin del mango (se aclara), comienzo de la almohadilla y las dos puntas */
    const en=(P,t)=>{const y=cl(yde(t),0,h-1),c=cen(y);return caja(P,y,c-hw,c+hw)};
    const e1=cl(en(Pl,.465)-en(Pl,.41),-.5,1),e2=cl(en(Pr,.835)-en(Pr,.77),-.1,.25);
    const pu=cl(Math.abs(en(Pl,1.03)-en(Pl,.97))+Math.abs(en(Pr,1.03)-en(Pr,.97)),0,.3)+.6*cl(Math.abs(en(Pl,-.03)-en(Pl,.04))+Math.abs(en(Po,-.03)-en(Po,.04)),0,.5);
    return mo/nm+.35*mc/nm+1.8*pa/np+.6*ps/np+.5*bs+.35*e1+.7*e2+.35*pu-.8*v};
  /* primera pasada: el mismo dibujo con pocas filas y sin mirar los lados, para descartar rápido */
  const rap=(ca,cb,y0,L,rev)=>{const hw=L*.027;let o=0,l=0,r=0;for(const t of [.53,.65,.76]){const y=Math.round(y0+(rev?1-t:t)*L);if(y<0||y>=h)return -9;const c=ca+(cb-ca)*(y/h);o+=caja(Po,y,c-hw,c+hw);l+=caja(Pl,y,c-hw,c+hw);r+=caja(Pr,y,c-hw,c+hw)}o/=3;l/=3;r/=3;
    let m=0,n=0,p=0;for(const t of [.1,.36,.4]){const y=Math.round(y0+(rev?1-t:t)*L);if(y<0||y>=h)continue;const c=ca+(cb-ca)*(y/h);m+=.6*cl(caja(Po,y,c-hw,c+hw)-o,-.3,.8)+.4*cl(l-caja(Pl,y,c-hw,c+hw),-.3,1);n++}if(n<2)return -9;
    for(const t of [.87,.94]){const y=Math.round(y0+(rev?1-t:t)*L);if(y<0||y>=h)return -9;const c=ca+(cb-ca)*(y/h);p+=cl(caja(Pr,y,c-hw,c+hw)-r,-.1,.3)}return m/n+.9*p};
  let M=null;const prueba=(ca,cb,y0,L,rev)=>{const v=punt(ca,cb,y0,L,rev);if(!M||v>M.v)M={v,ca,cb,y0,L,rev}};
  const Lm=1034/F;let CA=[];
  for(const rev of [false,true])for(let q=.74;q<=1.06;q+=.045){const L=Lm*q;for(let y0=Math.max(-6,h/2-Lm/2-10);y0+L<=h/2+Lm/2+11;y0+=5)for(let ca=w*.2;ca<=w*.8;ca+=2.5)for(let d=-20;d<=20;d+=5){const v=rap(ca,ca+d,y0,L,rev);if(v>.12)CA.push({v,ca,cb:ca+d,y0,L,rev})}}
  CA.sort((a,b)=>b.v-a.v);CA=CA.slice(0,900);for(const c of CA)c.v=punt(c.ca,c.cb,c.y0,c.L,c.rev);CA=CA.filter(c=>c.v>.3);
  /* se afinan los mejores calces, no solo el primero */
  CA.sort((a,b)=>b.v-a.v);const ini=[];for(const c of CA){if(ini.length>=5)break;if(!ini.some(m=>m.rev===c.rev&&Math.abs(m.y0-c.y0)<9&&Math.abs(m.ca-c.ca)<6&&Math.abs(m.L-c.L)<14))ini.push(c)}
  if(!ini.length)return{ok:false,motivo:"sintira",v:null};
  let ME=null;for(const c of ini){M=c;for(const [a,b,d] of [[1.2,2,3],[.6,1,1.5],[.3,.5,.7]])for(let v=0;v<3;v++){const m=M;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)prueba(m.ca+i*a,m.cb+j*a,m.y0,m.L,m.rev);const m2=M;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)prueba(m2.ca,m2.cb,m2.y0+i*b,m2.L+j*d,m2.rev)}if(!ME||M.v>ME.v)ME=M}
  M=ME;if(M.v<1)return{ok:false,motivo:"sintira",v:+M.v.toFixed(3),pose:M,fila:{},fm:300};
  /* 3. la tira derecha: N filas a lo largo (el mango primero), con el centro de la tira */
  const N=1000,E=.03,K=22,R=new Float32Array(N),G=new Float32Array(N),B=new Float32Array(N),hw=M.L*F*.016;
  const lee=(X,Y,o)=>{X=X<0?0:X>W-1.01?W-1.01:X;Y=Y<0?0:Y>H-1.01?H-1.01:Y;const x=X|0,y=Y|0,fx=X-x,fy=Y-y,p=(y*W+x)*4;for(let c=0;c<3;c++)o[c]=px[p+c]*(1-fx)*(1-fy)+px[p+4+c]*fx*(1-fy)+px[p+W*4+c]*(1-fx)*fy+px[p+W*4+4+c]*fx*fy};
  const pend=(M.cb-M.ca)/h,o=[0,0,0],med=a=>{a.sort((x,y)=>x-y);return a[a.length>>1]};
  const pos=(t,s)=>{const tt=M.rev?1-t:t,y=(M.y0+tt*M.L)*F,x=(M.ca+(M.cb-M.ca)*(y/F/h))*F;return[x+s,y-s*pend]};
  for(let i=0;i<N;i++){const t=-E+i/(N-1)*(1+2*E),a=[],b=[],c=[];for(let j=0;j<K;j++){const q=pos(t,(j/(K-1)*2-1)*hw);lee(q[0],q[1],o);a.push(o[0]);b.push(o[1]);c.push(o[2])}R[i]=med(a);G[i]=med(b);B[i]=med(c)}
  const fil=t=>Math.round((t+E)/(1+2*E)*(N-1)),tde=i=>i/(N-1)*(1+2*E)-E,prom=(A,a,b)=>{let s=0;for(let i=a;i<b;i++)s+=A[i];return s/(b-a)};
  const S2=new Float32Array(N);{const K2=30,hw2=M.L*F*.0235,v=[];for(let i=0;i<N;i++){const t=-E+i/(N-1)*(1+2*E);v.length=0;for(let j=0;j<K2;j++){const q=pos(t,(j/(K2-1)*2-1)*hw2);lee(q[0],q[1],o);v.push(Math.log((o[0]+1)/(o[1]+1)))}v.sort((a,b)=>a-b);let m=0;for(let j=6;j<K2-6;j++)m+=v[j];S2[i]=m/(K2-12)}}
  /* fin del mango: donde se aclara y pierde el color */
  const L3=i=>(R[i]+G[i]+B[i])/3,O3=i=>(Math.max(G[i],B[i])-R[i])/(Math.max(R[i],G[i],B[i])+1);let fm=null,mj=0;
  const pm=(f,a,b)=>{let s=0;for(let i=a;i<b;i++)s+=f(i);return s/(b-a)};
  for(let i=fil(.34);i<fil(.52);i++){const a=pm(O3,i-15,i-4),b=pm(O3,i+4,i+15);if(a>.07&&b<a-.05){const d=pm(L3,i+4,i+15)-pm(L3,i-15,i-4);if(d>mj){mj=d;fm=i}}}
  if(fm===null||mj<18)return{ok:false,motivo:"sintira",v:+M.v.toFixed(3),paso:"mango",pose:M,fila:{},fm:300};
  /* color del mango, comparado con la franja blanca de la tira: verde = Twinsensor, azul = Trisensor */
  const bl=[0,1,2].map(c=>pm(i=>[R,G,B][c][i],fm+30,fm+80)),mg=[0,1,2].map(c=>med([...Array(60)].map((_,j)=>[R,G,B][c][fm-78+j])));
  const rel=mg.map((v,c)=>v/bl[c]),tono=(rel[1]-rel[2])/(Math.max(...rel)+.01),duda=tono>-.02&&tono<.14;let kit=tono>.06?"twin":"tri";
  if(op.solo)return{ok:true,v:+M.v.toFixed(3),pose:M}; /* solo saber si la tira está en el marco (cámara en vivo) */
  /* 4. las líneas: rojo contra verde, suavizado; inicio de la almohadilla y desplazamiento común que mejor calza */
  const s0=new Float32Array(N);for(let i=0;i<N;i++)s0[i]=Math.log((R[i]+1)/(G[i]+1));
  const S3=new Float32Array(N),S=new Float32Array(N),ker=[.03,.09,.23,.3,.23,.09,.03];for(let i=0;i<N;i++){let v=0;for(let j=-3;j<=3;j++)v+=ker[j+3]*s0[Math.min(N-1,Math.max(0,i+j))];S[i]=v;let v2=0;for(let j=-3;j<=3;j++)v2+=ker[j+3]*S2[Math.min(N-1,Math.max(0,i+j))];S3[i]=v2}
  const mediana=(a,b)=>med(Array.from(S.subarray(a,b)));const u=(N-1)/(1+2*E);let T=TIRA_KIT[kit].L;
  /* altura de una línea en la fila i: se ajusta «fondo curvo suave + pico angosto» en una ventana; así una mancha ancha no cuenta como línea */
  const VE=17,base=[];{const f=[];for(let j=-VE;j<=VE;j++){const x=j/VE,g=Math.exp(-.5*(j/5)*(j/5));f.push([1,x,x*x,g])}
    /* mínimos cuadrados: pesos para sacar la altura del pico de los 2·VE+1 valores */
    const Q=[...Array(4)].map((_,a)=>[...Array(4)].map((_,b)=>f.reduce((v,r)=>v+r[a]*r[b],0)).concat([...Array(4)].map((_,b)=>a===b?1:0)));
    for(let i=0;i<4;i++){const p=Q[i][i];for(let j=0;j<8;j++)Q[i][j]/=p;for(let k=0;k<4;k++)if(k!==i){const m=Q[k][i];for(let j=0;j<8;j++)Q[k][j]-=m*Q[i][j]}}
    for(const r of f)base.push([0,1,2,3].map(a=>r.reduce((v,x,b)=>v+x*Q[a][4+b],0)))}
  const area=i=>{if(i<VE||i>=N-VE)return 0;let v=0;for(let j=-VE;j<=VE;j++)v+=base[j+VE][3]*S[i+j];return v};
  const ajuste=i=>{let c=[0,0,0,0],v=0;for(let j=-VE;j<=VE;j++)for(let a=0;a<4;a++)c[a]+=base[j+VE][a]*S[i+j];for(let j=-VE;j<=VE;j++){const x=j/VE,q=S[i+j]-c[0]-c[1]*x-c[2]*x*x-c[3]*Math.exp(-.5*(j/5)*(j/5));v+=q*q}return Math.sqrt(v/(2*VE+1))};
  /* las líneas y el comienzo de la almohadilla se buscan juntos, desde el fin del mango: así la escala sale bien aunque un dedo tape la
     punta del mango o la tira sea un poco más larga que el marco */
  const fl=(f,d,e)=>Math.round(fm+u*e*(f+d)),AR=new Float32Array(N),PS=new Float32Array(N);for(let i=0;i<N;i++)AR[i]=cl(area(i),0,.07);
  {const ac=new Float32Array(N+1);for(let i=0;i<N;i++)ac[i+1]=ac[i]+S[i];const m=(a,b)=>(ac[b]-ac[a])/(b-a);
    for(let i=32;i<N-44;i++){let mn=9;for(let j=6;j<40;j+=4)mn=Math.min(mn,S[i+j]);PS[i]=cl(Math.min(m(i+6,i+42),mn+.03)-Math.max(m(i-30,i-10),m(i-20,i-8)),0,.13)}}
  /* picos que se ven en la membrana: si un calce deja una línea fuerte sin explicar, está corrido */
  /* dónde termina de verdad la almohadilla: si un dedo tapa la punta del mango, el largo de la tira sale corto y aquí se corrige */
  let eF=1;{const col=t=>{const a=[0,0,0];for(let j=-3;j<=3;j++){const q=pos(t,j*hw*.3);if(q[1]<1||q[1]>H-2)return null;lee(q[0],q[1],o);for(let c=0;c<3;c++)a[c]+=o[c]/7}return[Math.log((a[0]+4)/(a[1]+4)),Math.log(a[0]+a[1]+a[2]+12)]};
    const pd=[];for(let t=.88;t<=.95;t+=.01){const c=col(t);if(c)pd.push(c)}
    if(pd.length>4){const r0=med(pd.map(x=>x[0])),l0=med(pd.map(x=>x[1]));let t=.95,m=0,ult=.95;for(;t<1.5;t+=.006){const c=col(t);if(!c){ult=null;break}if(Math.abs(c[0]-r0)<.07&&Math.abs(c[1]-l0)<.22){ult=t;m=0}else if(++m>3)break}
      if(ult!==null){const x=(ult-tde(fm))/.573;if(x>1.05&&x<1.5)eF=x}}}
  const PK=[];for(let i=fm+Math.round(.09*u);i<Math.min(N-VE,fm+Math.round(.53*u));i++)if(area(i)>.012&&area(i)>area(i-1)&&area(i)>=area(i+1)){const l=PK[PK.length-1];if(l&&i-l.i<12){if(area(i)>area(l.i)){l.i=i;l.v=AR[i]}}else PK.push({i,v:AR[i]})}
  /* a los lados de una línea fuerte la medida rebota: esos rebotes no son líneas */
  for(const q of PK)q.a=area(q.i);for(let j=PK.length-1;j>=0;j--)if(PK.some(q=>q!==PK[j]&&Math.abs(q.i-PK[j].i)<32&&PK[j].a<.55*q.a))PK[j].x=1;for(let j=PK.length-1;j>=0;j--)if(PK[j].x)PK.splice(j,1);
  const calce=kit=>{const T=TIRA_KIT[kit].L,K=Object.keys(T),HI=[];for(let e=.76;e<=1.421;e+=.01)for(let d=-.014;d<=.0141;d+=.0035){let v=0,sx=0;const de={},us=new Set();
      const f0=fl(TIRA_KIT[kit].ini,d,e)-22,f1=fl(TIRA_PAD,0,e)+70;
      for(const k of K){const c=fl(T[k],d,e);let m=null,mv=0;for(const q of PK){const x=Math.abs(q.i-c);if(x<10&&!us.has(q)){const y=q.v*(1-(x/11)*(x/11));if(y>mv){mv=y;m=q}}}if(m){us.add(m);de[k]=m;v+=mv}}
      let so=0;const f2=fl(TIRA_PAD,0,e)-20;for(const q of PK)if(!us.has(q)&&q.i>f0&&q.i<f1){sx+=q.v;if(q.i<f2)so=Math.max(so,q.v)}
      let p=0;for(let j=-26;j<=22;j+=2)p=Math.max(p,PS[cl(fl(TIRA_PAD,0,e)+j,0,N-1)]-Math.abs(j)*.0012);
      HI.push({v:v+.8*p-.8*sx-Math.abs(d)*.8-Math.max(0,Math.abs(e-eF)-.03)*.35,d,e,p,sx,so,de})}
  let mejor=HI[0];for(const x of HI)if(x.v>mejor.v)mejor=x;return mejor};
  let mejor=calce(kit);if(duda){const ot=kit==="tri"?"twin":"tri",m2=calce(ot);if(m2.v>mejor.v+(op.kit===kit?.05:op.kit===ot?-.03:.02)){kit=ot;mejor=m2;T=TIRA_KIT[kit].L}}
  const fa=fl(TIRA_PAD,0,mejor.e);
  const A={},P={};for(const k in T){const q=mejor.de[k];P[k]=q?q.i:fl(T[k],mejor.d,mejor.e);A[k]=q?Math.max(0,area(q.i)):0}
  /* las distancias entre líneas son fijas: con dos líneas bien marcadas se sabe la fila exacta de las demás, y ahí se mide con el ancho
     completo de la tira y contra el ruido de la membrana vacía, para distinguir una línea tenue de una que no está */
  const X=TIRA_KIT[kit].X,area2=i=>{if(i<VE||i>=N-VE)return 0;let v=0;for(let j=-VE;j<=VE;j++)v+=base[j+VE][3]*S3[i+j];return v};
  const fu=Object.keys(T).filter(k=>A[k]>.035);let ex=null,des=0;
  if(fu.length>1){const n=fu.length,mx=fu.reduce((v,k)=>v+X[k],0)/n,my=fu.reduce((v,k)=>v+P[k],0)/n;let sxy=0,sxx=0;for(const k of fu){sxy+=(X[k]-mx)*(P[k]-my);sxx+=(X[k]-mx)**2}const b=sxy/sxx;ex=k=>my+b*(X[k]-mx);
    for(const k in T){const c=Math.round(ex(k)),r=A[k]>.035?4:3;des=Math.max(des,A[k]>.035?Math.abs(P[k]-ex(k)):0);let m=-1;for(let i=c-r;i<=c+r;i++){const v=area2(i);if(v>m){m=v;P[k]=i}}A[k]=Math.max(0,m)}}
  /* ruido: lo típico (mediana) de la misma medida en las partes vacías de la membrana */
  const vac=[];{const f0=Math.min(...Object.values(P))-26,f1=Math.max(...Object.values(P));for(let i=f0;i<f1;i++)if(Object.values(P).every(p=>Math.abs(p-i)>21))vac.push(Math.abs(area2(i)))}
  const ru=vac.length>8?med(vac)*1.5:.003;
  const nit=mj,res={ok:true,kit,nom:TIRA_KIT[kit].nom,tono:+tono.toFixed(2),v:+M.v.toFixed(3),fm,fa,area:{},raz:{},lin:{},fila:{},ruido:+ru.toFixed(4),e:mejor.e,eF,pad:mejor.p,pose:M};
  for(const k in T){res.area[k]=+A[k].toFixed(4);res.fila[k]=tde(P[k])}
  res.t={};for(const k in T)res.t[k]=+(A[k]/ru).toFixed(1);res.ex=!!ex;res.des=+des.toFixed(1);res.pk=PK.map(q=>[+((q.i-fm)/u/mejor.e).toFixed(3),+q.v.toFixed(3)]);res.d0=mejor.d;res.sx=+mejor.so.toFixed(3);const cm=ex?TIRA_MIN2:TIRA_MIN;
  if(mejor.so>.04||des>7)return Object.assign(res,{ok:false,motivo:"nolee"}); /* hay una línea que no calza con este kit: la tira está cortada, tapada o muy inclinada */
  if(A.C<cm)return Object.assign(res,{ok:false,motivo:"control"});
  let est="neg";const pos_=[],dud=[];
  for(const k in T){if(k==="C")continue;const q=A[k]<cm?0:A[k]/A.C; /* una línea que no se distingue del fondo no está */res.raz[k]=+q.toFixed(2);res.lin[k]=q>=(A.C<TIRA_TEN?TIRA_NEGT:TIRA_NEG)&&A[k]-A.C>=TIRA_DIF&&(A[k]>=.045||q>=3)?"neg":q<=TIRA_POS?"pos":"dud";if(res.lin[k]==="pos")pos_.push(k);if(res.lin[k]==="dud")dud.push(k)}
  if(pos_.length)est="pos";else if(dud.length)return Object.assign(res,{ok:false,motivo:A.C<TIRA_TEN?"control":"dudosa",dud}); /* con el control muy tenue no es «posible positiva»: hay que repetir la foto */
  return Object.assign(res,{res:est,pos:pos_})}

/* la misma foto se lee tres veces, movida unos puntos: «Negativa» sale solo si las tres coinciden */
function tiraMover(px,dx,dy,e,g){const W=TIRA_W,H=TIRA_H,o=new Uint8ClampedArray(px.length),c=Math.cos(g)/e,s=Math.sin(g)/e;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const X=x-W/2-dx,Y=y-H/2-dy;let u=c*X+s*Y+W/2,v=-s*X+c*Y+H/2;u=u<0?0:u>W-1.01?W-1.01:u;v=v<0?0:v>H-1.01?H-1.01:v;
    const a=u|0,b=v|0,f=u-a,h=v-b,p=(b*W+a)*4,q=(y*W+x)*4;for(let k=0;k<3;k++)o[q+k]=px[p+k]*(1-f)*(1-h)+px[p+4+k]*f*(1-h)+px[p+W*4+k]*(1-f)*h+px[p+W*4+4+k]*f*h;o[q+3]=255}
  return o}
const TIRA_MOV=[[5,-9,1.02,.012],[-6,8,.975,-.014]];
function tiraLeer3(px,op){const L=[tiraLeer(px,op)];if(!L[0].ok&&(L[0].motivo==="sintira"))return L[0];for(const m of TIRA_MOV)L.push(tiraLeer(tiraMover(px,...m),op));return tiraJuntar(L)}
/* L: varias lecturas de la misma tira (de una foto o de varios cuadros seguidos de la cámara) */
function tiraJuntar(L){const ok=L.filter(r=>r.ok),pos=ok.filter(r=>r.res==="pos"),neg=ok.filter(r=>r.res==="neg"),dud=L.filter(r=>r.motivo==="dudosa"),n=L.length;
  const con=(r,x)=>Object.assign({},r,x,{lecturas:L.map(z=>z.ok?z.res:z.motivo)}),kits=new Set(ok.map(r=>r.kit));
  if(neg.length===n&&kits.size===1)return con(neg[0],{});
  if(pos.length*2>n&&kits.size===1){const v={};for(const r of pos)for(const k of r.pos)v[k]=(v[k]||0)+1;const p=Object.keys(TIRA_KIT[pos[0].kit].L).filter(k=>v[k]*2>pos.length);const b=pos.find(r=>r.pos.join()===p.join())||pos[0];return con(b,{})}
  if(kits.size>1)return con(L[0],{ok:false,motivo:"nolee"});
  if(dud.length||(pos.length&&pos.length+neg.length===n)||(pos.length&&pos.length+neg.length+dud.length>1))return con(dud[0]||pos[0],{ok:false,motivo:"dudosa"});
  const m=L.find(r=>!r.ok)||L[0];return con(m,{ok:false,motivo:m.motivo||"nolee"})}

/* ============================================================
   Cámara con el marco, pantalla del punto y aviso de la positiva
   ============================================================ */
/* it.tira: el resultado que se envía { kit, res, pos, posible, raz, por, app, antes, intentos, hora }.
   it.at: lo que solo usa este teléfono { est: "ok"|"no"|"dud"|"mano", motivo, dud, fallas, img, lin, app, kit } (no se envía). */
const TIRA_ORD=ORD_TIRA_LIN; /* líneas de prueba de cada kit, en su orden */
const AT_MARCO=.145,AT_ZOOM=2; /* ancho del marco según su alto; acercamiento: el teléfono no enfoca a menos de 15 o 20 cm */
let AT=null;
const atEnVivo=()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
function atMedidas(){const vw=innerWidth,vh=innerHeight,ch=vh<740,top=ch?70:100,pie=ch?160:190,h=Math.max(220,Math.min(560,vh-top-pie-16)),w=Math.round(h*AT_MARCO);return{vw,vh,h,w,top,cx:vw/2,cy:top+h/2,pie}}
/* dibuja lo que se ve en la pantalla alrededor del marco: k = puntos del dibujo por punto de pantalla */
function atDibujar(f,iw,ih,v,c,k){const g=c.getContext("2d",{willReadFrequently:true});g.setTransform(1,0,0,1,0,0);g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
  g.translate(c.width/2,c.height/2);g.scale(k,k);g.translate(v.x,v.y);g.rotate(v.r);g.scale(v.s,v.s);g.drawImage(f,-iw/2,-ih/2);return g}
function atLienzo(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c}
const atPausa=ms=>new Promise(r=>setTimeout(r,ms));
/* foto para guardar: más ancha que la tira, con sala, fecha y hora */
async function atGuardable(c,marca){const g=c.getContext("2d");g.setTransform(1,0,0,1,0,0);if(marca){const fs=Math.max(12,Math.round(c.width/42));g.fillStyle="rgba(0,0,0,.6)";g.fillRect(0,c.height-fs*1.9,c.width,fs*1.9);g.fillStyle="#fff";g.font=`600 ${fs}px system-ui, sans-serif`;g.textBaseline="middle";g.fillText(marca,fs*.6,c.height-fs*.95,c.width-fs*1.2)}
  let b=null;for(const q of [.86,.78,.68,.55]){b=await new Promise(r=>c.toBlob(r,"image/jpeg",q));if(b&&b.size<600000)break}return b}
/* la tira derecha, para mostrarla con el nombre de cada línea al lado */
function atTira(px,r){const p=r&&r.pose;if(!p||!r.fila||!Object.keys(r.fila).length)return null;const W=TIRA_W,H=TIRA_H,F=4,h=H/F,tde=i=>i/999*1.06-.03,t0=tde(r.fm)-.03,t1=tde(r.fa||r.fm+380)+.045,c=atLienzo(116,400),g=c.getContext("2d"),o=g.createImageData(116,400),pend=(p.cb-p.ca)/h,an=p.L*F*.032;
  for(let y=0;y<400;y++){const t=t0+(t1-t0)*y/399,tt=p.rev?1-t:t,Y0=(p.y0+tt*p.L)*F,X0=(p.ca+(p.cb-p.ca)*(Y0/F/h))*F;for(let x=0;x<116;x++){const s=(x/57.5-1)*an*(p.rev?-1:1);let X=X0+s,Y=Y0-s*pend;X=X<0?0:X>W-1.01?W-1.01:X;Y=Y<0?0:Y>H-1.01?H-1.01:Y;const a=X|0,b=Y|0,fx=X-a,fy=Y-b,q=(b*W+a)*4,z=(y*116+x)*4;for(let k=0;k<3;k++)o.data[z+k]=px[q+k]*(1-fx)*(1-fy)+px[q+4+k]*fx*(1-fy)+px[q+W*4+k]*(1-fx)*fy+px[q+W*4+4+k]*fx*fy;o.data[z+3]=255}}
  g.putImageData(o,0,0);const lin={};for(const k in r.fila)lin[k]=+((r.fila[k]-t0)/(t1-t0)*100).toFixed(1);return{img:c.toDataURL("image/jpeg",.85),lin}}
/* abre la cámara (o la foto elegida) y devuelve { blob, r, tira } o null si se cancela */
function atFotografiar(op){op=op||{};return new Promise(async fin=>{
  if(AT)AT.cerrar(null);let M=atMedidas(),m=document.createElement("div");m.className="at-cam";m.setAttribute("role","dialog");m.setAttribute("aria-modal","true");m.setAttribute("aria-label","Fotografiar la tira de antibiótico");
  m.innerHTML=`<div class="at-vis"></div><div class="at-arr"><button type="button" data-at="no">Cancelar</button><b>Tira de antibiótico</b><span></span></div>
    <div class="at-marco" style="top:${M.top}px;width:${M.w}px;height:${M.h}px"></div>
    <div class="at-pie" style="height:${M.pie}px"><p class="g" aria-live="polite">Pon la tira dentro del marco</p><div class="at-ctl"><button type="button" class="at-disp" data-at="foto" aria-label="Tomar la foto" disabled><i></i></button></div></div>`;
  document.body.appendChild(m);const q=s=>m.querySelector(s),txt=q(".g"),marco=q(".at-marco"),disp=q(".at-disp"),vis=q(".at-vis");
  let stream=null,vivo=true,F=null,ocupado=false;const cL=atLienzo(TIRA_W,TIRA_H);
  const yo={m,cerrar(v){if(!vivo)return;vivo=false;try{if(stream)stream.getTracks().forEach(t=>t.stop())}catch(e){}removeEventListener("keydown",tecla,true);removeEventListener("resize",medir);m.remove();if(AT===yo)AT=null;fin(v||null)}};AT=yo;
  const tecla=e=>{if(e.key==="Escape"){e.stopPropagation();yo.cerrar(null)}};addEventListener("keydown",tecla,true);
  const medir=()=>{const v=atMedidas();if(ocupado||(v.vw===M.vw&&v.vh===M.vh))return;M=v;marco.style.cssText=`top:${M.top}px;width:${M.w}px;height:${M.h}px`;q(".at-pie").style.height=M.pie+"px";if(F&&F.vivo)F.f.style.transform=`translateY(${M.cy-M.vh/2}px) scale(${F.z})`;else if(F)F.f.style.top=M.cy+"px"};addEventListener("resize",medir);
  /* v: cómo está puesta la imagen en la pantalla, respecto del centro del marco */
  const leePx=()=>atDibujar(F.f,F.iw(),F.ih(),F.v,cL,TIRA_W/(2*M.w)).getImageData(0,0,TIRA_W,TIRA_H).data;
  const guarda=async()=>{const alto=M.h*1.12,k=1500/alto,c=atLienzo(Math.round(Math.min(M.vw,alto*.75)*k),1500);atDibujar(F.f,F.iw(),F.ih(),F.v,c,k);return c};
  const tomar=async()=>{if(ocupado||!F)return;ocupado=true;disp.disabled=true;m.classList.add("lee");txt.textContent="Leyendo la tira…";
    try{const P=[],foto=await guarda();P.push(leePx());if(F.vivo){try{if(navigator.vibrate)navigator.vibrate(20)}catch(e){}for(let i=0;i<2;i++){await atPausa(110);if(!vivo)return;P.push(leePx())}F.f.pause()}
      await atPausa(30);let r;
      if(F.vivo){const L=[];for(let i=0;i<P.length;i++){const x=tiraLeer(P[i],{kit:op.kit});x.ix=i;L.push(x);await atPausa(0);if(!vivo)return}r=tiraJuntar(L)}
      else{r=tiraLeer3(P[0],{kit:op.kit});r.ix=0}
      const tira=atTira(P[r.ix||0],r),blob=await atGuardable(foto,op.marca);yo.cerrar({blob,r,tira})}
    catch(e){console.error("tira",e);ocupado=false;disp.disabled=false;m.classList.remove("lee");txt.textContent="No se pudo leer. Inténtalo de nuevo.";try{if(F&&F.vivo)F.f.play()}catch(x){}}};
  m.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-at]");if(!b)return;const a=b.dataset.at;if(a==="no")yo.cerrar(null);if(a==="foto")tomar();if(a==="gira"&&F){F.v.r+=Math.PI/2;const x=F.v.x;F.v.x=-F.v.y;F.v.y=x;pone()}if(a==="mas"||a==="menos")escala(a==="mas"?1.15:1/1.15)});
  /* foto elegida o tomada con la cámara del teléfono: se mueve y se agranda hasta que la tira quede dentro del marco */
  const pone=()=>{if(F&&!F.vivo)F.f.style.transform=`translate(-50%,-50%) translate(${F.v.x}px,${F.v.y}px) rotate(${F.v.r}rad) scale(${F.v.s})`};
  const escala=(k,cx,cy)=>{if(!F||F.vivo)return;const s=Math.max(F.min,Math.min(F.min*14,F.v.s*k));k=s/F.v.s;cx=cx||0;cy=cy||0;F.v.x=cx-(cx-F.v.x)*k;F.v.y=cy-(cy-F.v.y)*k;F.v.s=s;pone()};
  const conFoto=async file=>{const url=URL.createObjectURL(file),i=new Image();i.className="at-img";i.alt="";try{await new Promise((s,n)=>{i.onload=s;i.onerror=n;i.src=url})}catch(e){URL.revokeObjectURL(url);txt.textContent="No se pudo abrir la foto. Tómala de nuevo.";return}
    if(!vivo)return;vis.textContent="";vis.appendChild(i);i.style.top=M.cy+"px";const min=Math.min(M.vw/i.naturalWidth,M.h/i.naturalHeight);F={f:i,iw:()=>i.naturalWidth,ih:()=>i.naturalHeight,vivo:false,min:min*.6,v:{x:0,y:0,r:i.naturalWidth>i.naturalHeight?Math.PI/2:0,s:Math.max(M.h*1.1/Math.max(i.naturalWidth,i.naturalHeight),min)}};
    m.classList.add("conimg");txt.textContent="Mueve y agranda la foto hasta que la tira quede dentro del marco";q(".at-ctl").innerHTML=`<button type="button" class="at-b" data-at="menos" aria-label="Achicar">−</button><button type="button" class="at-b" data-at="mas" aria-label="Agrandar">+</button><button type="button" class="at-b" data-at="gira">Girar</button><button type="button" class="at-b pri" data-at="foto">Leer</button>`;pone();
    const D=new Map();let ant=null;const est=()=>{const p=[...D.values()];if(p.length===1)return{x:p[0].x,y:p[0].y,d:0,a:0};const [a,b]=p;return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y),a:Math.atan2(b.y-a.y,b.x-a.x)}};
    vis.onpointerdown=e=>{D.set(e.pointerId,{x:e.clientX-M.cx,y:e.clientY-M.cy});try{vis.setPointerCapture(e.pointerId)}catch(x){}ant=est()};
    vis.onpointermove=e=>{if(!D.has(e.pointerId))return;D.set(e.pointerId,{x:e.clientX-M.cx,y:e.clientY-M.cy});const n=est();if(ant){F.v.x+=n.x-ant.x;F.v.y+=n.y-ant.y;if(ant.d&&n.d){escala(n.d/ant.d,n.x,n.y);const g=n.a-ant.a,x=F.v.x-n.x,y=F.v.y-n.y,c=Math.cos(g),s=Math.sin(g);F.v.x=n.x+x*c-y*s;F.v.y=n.y+x*s+y*c;F.v.r+=g}pone()}ant=n};
    vis.onpointerup=vis.onpointercancel=e=>{D.delete(e.pointerId);ant=D.size?est():null};
    vis.onwheel=e=>{e.preventDefault();escala(e.deltaY<0?1.08:1/1.08,e.clientX-M.cx,e.clientY-M.cy)}};
  const sinCamara=t=>{txt.textContent=t;q(".at-ctl").innerHTML=`<label class="at-b pri">Tomar foto<input type="file" accept="image/*" capture="environment" hidden></label>`;q("input").onchange=async e=>{const f=e.target.files&&e.target.files[0];e.target.value="";if(!f)return;
    if(!(await osFotoReciente(f))){txt.textContent=`Usa una foto tomada en este momento (máximo ${ORD_MAX_MIN} minutos).`;return}conFoto(f)}};
  if(op.archivo){conFoto(op.archivo);return}
  if(!atEnVivo()){sinCamara("Toma la foto de la tira de cerca, con buena luz");return}
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:3840},height:{ideal:2160}},audio:false})}
  catch(e){if(vivo)sinCamara("No se pudo abrir la cámara. Revisa el permiso de cámara, o toma la foto con el botón.");return}
  if(!vivo){stream.getTracks().forEach(t=>t.stop());return}
  const vd=document.createElement("video");vd.className="at-v";vd.muted=true;vd.autoplay=true;vd.setAttribute("playsinline","");vis.appendChild(vd);vd.srcObject=stream;try{await vd.play()}catch(e){}
  for(let i=0;i<100&&vivo&&!vd.videoWidth;i++)await atPausa(50);if(!vivo)return;if(!vd.videoWidth){sinCamara("La cámara no respondió. Toma la foto con el botón.");return}
  /* acercamiento: el de la cámara si lo tiene (más nítido); si no, el de la pantalla. Enfoque continuo si se puede pedir */
  let z=AT_ZOOM;try{const t=stream.getVideoTracks()[0],c=t.getCapabilities?t.getCapabilities():{};if(c.focusMode&&c.focusMode.includes("continuous"))await t.applyConstraints({advanced:[{focusMode:"continuous"}]}).catch(()=>{});
    if(c.zoom&&c.zoom.max){const v=c.zoom.min>=50?c.zoom.min*AT_ZOOM:AT_ZOOM;if(v>=c.zoom.min&&v<=c.zoom.max){await t.applyConstraints({advanced:[{zoom:v}]});const s=t.getSettings?t.getSettings():{};if(Math.abs((s.zoom||0)-v)<v*.1)z=1}}}catch(e){}
  if(!vivo)return;const cob=()=>Math.max(M.vw/vd.videoWidth,M.vh/vd.videoHeight)*z;vd.style.transform=`translateY(${M.cy-M.vh/2}px) scale(${z})`;
  F={f:vd,iw:()=>vd.videoWidth,ih:()=>vd.videoHeight,vivo:true,z,get v(){return{x:0,y:0,r:0,s:cob()}}};disp.disabled=false;
  /* el marco se pone verde cuando la app encuentra la tira */
  while(vivo&&!ocupado){let t=0;if(vd.readyState>=2){const a=performance.now();let ok=false;try{ok=!!tiraLeer(leePx(),{solo:1}).ok}catch(e){}t=performance.now()-a;if(vivo&&!ocupado)marco.classList.toggle("ok",ok)}await atPausa(Math.max(400,t*3))}
})}

/* ---------- el punto en el check list de la sala ---------- */
const AT_MOT={sintira:"No se encontró la tira en la foto.",control:"No se ve la línea de control.",nolee:"Las líneas no se distinguen bien.",dudosa:""};
const atNo=kit=>`No se detectaron ${ordTiraA(TIRA_ORD[kit]).replace(" y "," ni ")}.`;
const atLinea=(k,y,e,c)=>`<div class="at-l" style="top:${y}%"><span class="n">${TIRA_NOM[k]}<small>Línea ${k==="C"?"CTL":k}</small></span><span class="e ${c}">${e}</span></div>`;
function atTiraHTML(a,t,dud){if(!a||!a.img||!a.lin)return"";let L=Object.entries(a.lin).sort((x,y)=>x[1]-y[1]);const Y=L.map(x=>x[1]);for(let i=1;i<Y.length;i++)if(Y[i]-Y[i-1]<19)Y[i]=Y[i-1]+19;const ex=Math.max(0,(Y[Y.length-1]||0)-91);for(let i=0;i<Y.length;i++)Y[i]-=ex*(Y.length>1?i/(Y.length-1):1);
  return `<div class="at-tira"><img src="${esc(a.img)}" alt="Foto de la tira">${L.map(([k],i)=>k==="C"?atLinea(k,Y[i],"Se ve","ne"):dud&&dud.includes(k)?atLinea(k,Y[i],"Casi igual","mal"):t&&t.pos.includes(k)?atLinea(k,Y[i],"Positiva","mal"):atLinea(k,Y[i],"Negativa","ok")).join("")}</div>`}
/* a quiénes se avisó, o que hay que llamar */
const atPersonas=P=>(P||[]).map(p=>p.telefono?`<a href="tel:${esc(p.telefono.replace(/[^0-9+]/g,""))}">${esc(p.nombre)} (${esc(p.telefono)})</a>`:`<b>${esc(p.nombre)}</b>`);
const atY=L=>L.length<2?L.join(""):L.slice(0,-1).join(", ")+" y "+L[L.length-1];
function atEst(){const d=OS.d,it=d.items[ORD_TIRA]||{};return AT_AV.est[osSlot(d.fecha,d.turno)]||(it.at&&it.at.aviso)||null}
function atAvisoHTML(){const s=atEst();if(!s)return"";const P=atPersonas((s.para&&s.para.length?s.para:AT_AV.para)||[]),q=P.length?atY(P):"el administrador del campo";
  if(s.recibido)return `<div class="at-av ok"><b>${esc(s.recibido.nombre)} recibió el aviso${s.recibido.hora?" a las "+esc(atHora(s.recibido.hora)):""}.</b></div>`;
  if(s.avisado)return `<div class="at-av ok">Aviso enviado a ${q}${s.hora?" a las "+esc(atHora(s.hora)):""}. Se repite hasta que alguien lo confirme.</div>`;
  return `<div class="at-av mal"><b>${navigator.onLine===false?"Sin señal: el aviso todavía no sale.":"El aviso todavía no sale."}</b> Llama ahora a ${q}. La app sigue intentando.</div>`}
const atHora=iso=>{const d=new Date(iso);return isNaN(d)?"":ordP2(d.getHours())+":"+ordP2(d.getMinutes())};
function atItemHTML(k,it,cab,nc){const a=it.at||{},t=it.tira,ro=osRO(),bt=(ac,tx,pri,ic)=>`<button class="btn${pri?" pri":""}" data-a="${ac}">${ic?ORD_ICO_CAM:""}<span>${tx}</span></button>`;let h="";
  if(ro||(t&&a.est!=="mano"&&a.est!=="dud"&&a.est!=="no")){ /* con resultado */
    if(!t)return `<div class="it ods-it" id="ods-${k}" data-k="${k}">${cab}<div class="ods-ro"><span class="chip none">${it.estado?ORD_EST[it.estado]:"Sin respuesta"}</span>${osThumbs(it,k)}</div></div>`;
    const p=t.res==="pos",rev=ordTiraNC(t)&&!p;
    const tit=p?`${t.posible?"Posible positiva":"Positiva"} a ${ordTiraA(t.pos)}`:rev?"Por revisar":"Negativa";
    const sub=p?`No entregues esta leche. Avisa ahora al administrador del campo.`:rev?`${t.por==="persona"?"La marcaste negativa, pero la app leyó una positiva":"Esta foto sale negativa, pero la anterior salió positiva"}. No entregues la leche hasta que la revisen.`:atNo(t.kit);
    h=`<div class="at-res ${p||rev?"mal":"ok"}" role="status"><b>${esc(tit)}</b><span>${esc(sub)}</span></div>${!ro&&ordTiraNC(t)?atAvisoHTML():""}${a.img?atTiraHTML(a,t,t.posible?t.pos:null):`<div class="at-fot">${osThumbs(it,k)}</div>`}
      <p class="at-kit">Kit ${esc(ORD_TIRA_KIT[t.kit])} · ${t.por==="persona"?"marcada a mano":"leída por la app"}${t.hora?` a las ${esc(t.hora)}`:""}.${ro?"":" Compara el resultado con la tira."}</p>`;
    if(ro)h+=it.obs?`<p class="ods-robs">${esc(it.obs)}</p>`:"";
    else{h+=ordTiraNC(t)?`<textarea class="obs" rows="2" data-osobs="${k}" placeholder="Qué se hizo con la leche (obligatorio)">${esc(it.obs||"")}</textarea>${!String(it.obs||"").trim()?`<span class="ods-req" data-osreq="${k}">Falta escribir qué se hizo con la leche</span>`:""}`:"";
      h+=`<div class="at-bt">${bt("odnTFoto","Repetir foto")}${bt("odnTMano","No coincide")}</div>`}}
  else if(a.est==="mano"){const kit=a.kit||(t&&t.kit)||"";
    h=`<p class="at-pre">Mira la tira y marca lo que ves.</p>${a.fijo?"":`<p class="at-sub">¿Qué kit es?</p><div class="at-op">${Object.keys(ORD_TIRA_KIT).map(x=>`<button class="btn" data-a="odnTKit" data-v="${x}" aria-pressed="${kit===x}">${ORD_TIRA_KIT[x]}<small>mango ${x==="twin"?"verde":"azul"}</small></button>`).join("")}</div>`}
      ${kit?`<p class="at-sub">¿Qué líneas salen más claras que la de control, o no se ven?</p><div class="at-op una">${TIRA_ORD[kit].map(x=>`<button class="btn" data-a="odnTLin" data-v="${x}" aria-pressed="${(a.sel||[]).includes(x)}">${TIRA_NOM[x]} (línea ${x})</button>`).join("")}<button class="btn" data-a="odnTLin" data-v="" aria-pressed="${a.sel&&!a.sel.length?"true":"false"}">Ninguna: todas son iguales o más fuertes</button></div>
      <p class="at-kit">Si no se ve la línea de control, la prueba no sirve: haz otra tira.</p>`:""}
      <div class="at-bt">${bt("odnTFoto","Repetir foto")}<button class="btn pri" data-a="odnTManoOk" ${a.sel?"":"disabled"}>Guardar</button></div>`}
  else if(a.est==="dud"||a.est==="no"){const d=a.est==="dud",v=(a.fallas||0)>1;
    h=`<div class="at-res ${d?"mal":"av"}" role="status"><b>${d?"Posible positiva":"No se puede leer"}</b><span>${d?`La línea de ${ordTiraA(a.dud||[])} sale casi igual a la de control. Repite la foto para confirmar.`:esc(AT_MOT[a.motivo]||AT_MOT.nolee)}</span></div>
      ${d&&a.img?atTiraHTML(a,{pos:[]},a.dud):""}<div class="at-bt una">${bt("odnTFoto","Repetir foto",1,1)}${v?bt("odnTMano","Marcar el resultado a mano"):""}</div>
      ${d?"":`<div class="at-fot">${osThumbs(it,k)}</div><ul class="at-tips"><li>Acerca el teléfono hasta que la tira llene el marco.</li><li>Usa una hoja blanca de fondo y evita el reflejo y la sombra.</li>${a.motivo==="control"?"<li>Si en la tira tampoco se ve la línea de control, la prueba no sirve: haz otra.</li>":""}</ul>`}`}
  else h=`<p class="ods-ayuda"><b>Cómo hacerlo:</b> cuando la tira esté lista, ponla sobre una hoja blanca y toma la foto. La app lee el resultado.</p><div class="at-ini">${bt("odnTFoto","Fotografiar la tira",1,1)}</div>`;
  return `<div class="it ods-it" id="ods-${k}" data-k="${k}">${cab}${h}</div>`}
/* qué falta en el punto (barra de abajo) */
function atFalta(it){it=it||{};const a=it.at||{};if(a.est==="mano")return"Marca lo que ves en la tira.";if(a.est==="dud"||a.est==="no")return"Repite la foto de la tira.";if(!it.tira||!osNFotos(it,ORD_TIRA))return"Falta la foto de la tira.";
  return ordTiraNC(it.tira)&&!String(it.obs||"").trim()?"Escribe qué se hizo con la leche.":""}
/* guarda el resultado: estado del punto y, si hace falta, el aviso */
async function atResultado(it,t){const ant=it.tira;if((ant&&(ant.antes==="pos"||(ant.res==="pos"&&ant.por==="app")))&&t.res!=="pos")t.antes="pos";
  t.hora=ordHora();it.tira=t;it.estado=ordTiraNC(t)?"NC":"C";if(it.estado==="C")it.obs=it.obs||"";OS.d.mod[OS.d.parte]=true;await osGuardarBorrador();
  if(ordTiraNC(t)||t.por==="persona")await atAvisar(it)}
async function atClick(A,b){if(A==="odnTPrueba"||A==="odnTAviso")return atClickPanel(A);const k=ORD_TIRA,d=OS.d;if(!d||osRO())return true;const it=d.items[k]=d.items[k]||{},a=it.at=it.at||{},v=b.dataset.v;
  if(A==="odnTFoto"){const s=OS.sala?OS.sala.nombre:"",x=await atFotografiar({kit:a.kit||(it.tira&&it.tira.kit)||ordLs.get("lec.kit")||"",marca:`${s} · ${fmtD(d.fecha)} ${d.turno} · tira de antibiótico · ${ordHora()}`});if(!x||OS.d!==d)return true;
    if(!x.blob){toast("No se pudo guardar la foto. Tómala de nuevo.",5000);return true}
    const id=ordRid();await ordIdb.put("fotos",id,x.blob);osPonerFoto(it,0,{fotoLocal:id});await atLectura(it,x.r,x.tira);osItem(k);window.scrollTo(0,0);return true}
  if(A==="odnTMano"){a.volver=a.est||"";a.est="mano";a.sel=null;a.fijo=!!(it.tira&&it.tira.kit);a.kit=(it.tira&&it.tira.kit)||a.kit||"";osSucio();osItem(k);return true}
  if(A==="odnTKit"){a.kit=v;a.sel=null;osSucio();osItem(k);return true}
  if(A==="odnTLin"){if(!v)a.sel=[];else{const s=new Set(a.sel||[]);s.has(v)?s.delete(v):s.add(v);a.sel=s.size?TIRA_ORD[a.kit].filter(x=>s.has(x)):null}osSucio();osItem(k);return true}
  if(A==="odnTManoOk"){if(!a.sel||!a.kit)return true;const t=it.tira;if(t&&t.por==="app"&&t.kit===a.kit&&t.pos.join()===a.sel.join()&&a.volver==="ok"){a.est="ok";osSucio();osItem(k);return true} /* marcó lo mismo que leyó la app */
    const app=t&&t.por==="app"?t.res:(t&&t.app)||a.app||"sintira";
    const n={kit:a.kit,res:a.sel.length?"pos":"neg",pos:a.sel.slice(),por:"persona",app,intentos:a.int||1};a.est="ok";delete a.volver;await atResultado(it,n);osItem(k);osPintar();window.scrollTo(0,0);return true}
  return false}
/* lo que se hace con cada lectura. Dos «posible positiva» seguidas se tratan como positiva */
async function atLectura(it,r,tira){const a=it.at=it.at||{};a.int=(a.int||0)+1;a.img=tira?tira.img:"";a.lin=tira?tira.lin:null;if(r.kit)a.kit=r.kit;OS.d.mod[OS.d.parte]=true;
  if(r.ok){a.est="ok";a.fallas=0;a.dudas=0;a.app=r.res;ordLs.set("lec.kit",r.kit);await atResultado(it,{kit:r.kit,res:r.res,pos:r.pos.slice(),raz:Object.assign({},r.raz),por:"app",intentos:a.int});return}
  if(r.motivo==="dudosa"&&r.kit){const dud=(r.dud&&r.dud.length?r.dud:r.pos||[]).slice();a.dudas=(a.dudas||0)+1;
    if(a.dudas>1&&dud.length){a.est="ok";a.app="dudosa";await atResultado(it,{kit:r.kit,res:"pos",pos:dud,posible:true,raz:Object.assign({},r.raz),por:"app",intentos:a.int});return}
    a.est="dud";a.dud=dud}
  else{a.est="no";a.motivo=r.motivo}
  a.app=r.motivo;a.fallas=(a.fallas||0)+1;if(!(it.tira&&ordTiraNC(it.tira))){delete it.tira;delete it.estado}await osGuardarBorrador()}

/* ---------- aviso de la positiva: sale apenas se lee, sin esperar a que envíen el check list ---------- */
const AT_AV={est:{},para:[],cola:null,corre:false},AT_AVK="tira-avisos",AT_PK="lec.tira";
async function atCola(){if(!AT_AV.cola){let c=null;try{c=await ordIdb.get("kv",AT_AVK)}catch(e){}AT_AV.cola=Array.isArray(c)?c.filter(x=>x&&x.k===OS.clave&&ordDias(x.fecha,today())<3):[]}return AT_AV.cola}
async function atGuardaCola(){try{await ordIdb.put("kv",AT_AVK,AT_AV.cola)}catch(e){console.warn("avisos de la tira: quedan en memoria",e)}}
async function atAvisar(it){const d=OS.d,sl=osSlot(d.fecha,d.turno),C=await atCola(),t=it.tira,x={k:OS.clave,sl,fecha:d.fecha,turno:d.turno,tira:{kit:t.kit,res:t.res,pos:t.pos,posible:t.posible,por:t.por,app:t.app,antes:t.antes},hora:t.hora,quien:String(d.partes[d.parte].completadoPor||"").trim(),fotoLocal:it.fotoLocal||"",foto:it.foto||""};
  const i=C.findIndex(y=>y.sl===sl);if(i>=0)C[i]=x;else C.push(x);if(ordTiraNC(t))AT_AV.est[sl]=Object.assign({para:AT_AV.para},(AT_AV.est[sl]&&AT_AV.est[sl].avisado)?AT_AV.est[sl]:{avisado:false});await atGuardaCola();atEnviarAvisos()}
/* lo intenta ahora y cada 20 segundos hasta que el servidor lo reciba */
async function atEnviarAvisos(){if(AT_AV.corre||!ORD_SALA||!OS.clave)return;AT_AV.corre=true;let cambia=false;
  try{for(const x of (await atCola()).slice()){if(navigator.onLine===false)break;
      if(x.fotoLocal&&!x.foto){const di=OS.d&&osSlot(OS.d.fecha,OS.d.turno)===x.sl&&OS.d.items[ORD_TIRA];if(di&&di.foto)x.foto=di.foto; /* ya la subió el envío del control */
        else try{const blob=await ordIdb.get("fotos",x.fotoLocal);if(blob){const j=await Promise.race([osApi("/api/foto",{fecha:x.fecha,turno:x.turno,item:ORD_TIRA,id:x.fotoLocal},{method:"POST",body:blob,headers:{"Content-Type":"image/jpeg"}}),atPausa(12000).then(()=>{throw new Error("lento")})]);x.foto=j.ruta}}catch(e){}} /* sin la foto, el aviso sale igual */
      try{const r=await fetch(WORKER+"/ord/tira",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({k:x.k,fecha:x.fecha,turno:x.turno,tira:x.tira,foto:x.foto||"",quien:x.quien,hora:x.hora})}),j=await r.json();
        if(!r.ok)throw new Error(j.error||r.status);const C=AT_AV.cola,i=C.indexOf(x);if(i>=0){C.splice(i,1);await atGuardaCola()}
        if(j.aviso){AT_AV.est[x.sl]=j.aviso;if(j.aviso.para&&j.aviso.para.length)atPara(j.aviso.para);const it=OS.d&&osSlot(OS.d.fecha,OS.d.turno)===x.sl&&OS.d.items[ORD_TIRA];if(it&&it.at){it.at.aviso=j.aviso;osGuardarBorrador()}cambia=true}}
      catch(e){console.warn("aviso de la tira",e)}}}
  finally{AT_AV.corre=false;if(cambia)atPinta();const n=(AT_AV.cola||[]).length;clearTimeout(AT_AV.reloj);if(n)AT_AV.reloj=setTimeout(atEnviarAvisos,20000)}}
/* mientras se ve el resultado positivo: ¿alguien ya lo recibió? (el servidor no repite el aviso, solo contesta cómo va) */
async function atRefrescar(){try{if(!OS.d||navigator.onLine===false||document.visibilityState!=="visible"||!document.getElementById("ods-"+ORD_TIRA))return;const it=OS.d.items[ORD_TIRA],s=atEst();if(!it||!it.tira||!ordTiraNC(it.tira)||osRO()||(s&&s.recibido))return;if(!s||s.avisado)await atAvisar(it)}catch(e){}}
/* repinta solo la línea del aviso, para no sacar a la persona de lo que escribe */
function atPinta(){const el=document.getElementById("ods-"+ORD_TIRA);if(!el||!OS.d)return;const v=el.querySelector(".at-av"),h=atAvisoHTML();if(v&&h)v.outerHTML=h}
function atPara(P){AT_AV.para=P;ordLs.set(AT_PK,JSON.stringify(P))}
/* al abrir la sala: a quiénes se avisa (para poder llamar sin señal) y avisos que quedaron por salir */
async function atIniciar(){try{AT_AV.para=JSON.parse(ordLs.get(AT_PK)||"[]")||[]}catch(e){AT_AV.para=[]}atEnviarAvisos();setInterval(atRefrescar,60000);window.addEventListener("online",()=>{atPinta();atEnviarAvisos()});window.addEventListener("offline",atPinta);
  try{const r=await fetch(WORKER+"/ord/tira?k="+encodeURIComponent(OS.clave));if(r.ok){const j=await r.json();if(Array.isArray(j.para))atPara(j.para)}}catch(e){}}

/* ---------- panel › Salas y QR: a quiénes se avisa y prueba de la lectura (no guarda ni avisa) ---------- */
function atPanelHTML(){const adm=typeof esAdmin==="function"&&esAdmin(),t=ORD.tira,ph=typeof IS_PHONE!=="undefined"?IS_PHONE:matchMedia("(pointer:coarse)").matches;let h="";
  if(adm&&t){const L=(t.personas||[]).map(p=>`<b>${esc(p.nombre)}</b>`+(s=>s?` <small>(${esc(s)})</small>`:"")(ordEqCorto(p.correo,t.equipos))),u=(t.ultimas||[])[0];
    h=`<p>Una tira positiva se avisa por notificación y por correo a ${L.length?atY(L):"nadie todavía"}, y se repite hasta que alguien toque «Recibido».</p>${u?`<p class="note">Último aviso: ${esc(fmtD(u.fecha))}, ${esc(u.sala)} ${esc(u.turno)}; ${u.recibido?`lo recibió ${esc(u.recibido.nombre)}`:u.tipo==="revisar"?"para revisar":`${+u.avisos||0} ${u.avisos===1?"envío":"envíos"}, sin confirmar`}.</p>`:""}`}
  return `<section class="card at-pan"><h2 class="ds-f-seccion">Tira de antibiótico</h2>${h}<p class="note">«Probar la lectura» no guarda nada ni avisa a nadie.</p>
    <div class="btns"><button class="btn" data-a="odnTPrueba">${ORD_ICO_CAM}<span>Probar la lectura${ph?"":" con la cámara"}</span></button><label class="btn">${ORD_ICO_GAL}<span>${ph?"Galería":"Subir foto"}</span><input type="file" accept="image/*" hidden id="odnTArch"></label>${adm&&t?`<button class="btn" data-a="odnTAviso" ${ORD._tpr?"disabled":""}>${ORD._tpr?"Enviando…":"Enviarme una prueba del aviso"}</button>`:""}</div></section>`}
async function atPrueba(archivo){const x=await atFotografiar({archivo});if(!x)return;const r=x.r,a=x.tira||{},ok=r.ok,d=r.motivo==="dudosa";
  ordHoja("Prueba de lectura",`<div class="at-res ${ok&&r.res==="neg"?"ok":ok||d?"mal":"av"}" role="status"><b>${ok?(r.res==="neg"?"Negativa":`Positiva a ${ordTiraA(r.pos)}`):d?"Posible positiva":"No se puede leer"}</b><span>${ok?(r.res==="neg"?atNo(r.kit):"En la sala, aquí saldría el aviso."):d?`La línea de ${ordTiraA(r.dud||r.pos||[])} sale casi igual a la de control. En la sala pediría repetir la foto.`:esc(AT_MOT[r.motivo]||AT_MOT.nolee)}</span></div>
    ${a.img&&(ok||d)?atTiraHTML(a,ok?{pos:r.pos}:{pos:[]},d?r.dud||[]:null):""}${r.kit&&(ok||d)?`<p class="at-kit">Kit ${esc(ORD_TIRA_KIT[r.kit])}. Es una prueba: no se guardó ni se avisó a nadie.</p>`:`<p class="at-kit">Es una prueba: no se guardó ni se avisó a nadie.</p>`}
    <div class="at-bt una"><button class="btn pri" data-a="odnTPrueba">${ORD_ICO_CAM}<span>Probar otra</span></button></div>`)}
document.addEventListener("change",e=>{const t=e.target;if(!t||t.id!=="odnTArch")return;const f=t.files&&t.files[0];t.value="";if(f)atPrueba(f)});
async function atClickPanel(A){if(A==="odnTPrueba"){document.querySelectorAll(".modal").forEach(m=>{if(m.querySelector('[data-a="odnTPrueba"]'))m.remove()});await atPrueba();return true}
  if(A==="odnTAviso"){if(ORD._tpr)return true;ORD._tpr=1;render();try{const r=await srvFetch("/ord/avisos/tira",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}),j=await r.json();if(!r.ok)throw j;
      toast(`Prueba enviada solo a ti: ${j.push?"llegó la notificación":"sin notificación (no la tienes activa en ningún equipo)"} y ${j.correo?"salió el correo":"el correo falló"}.`,7000)}catch(e){toast("No se pudo enviar la prueba: "+((e&&(e.error||e.message))||"error"),5000)}finally{ORD._tpr=0;render()}return true}
  return false}

/* ---------- el link del aviso (?tira=…): lo abre quien lo recibe, sin iniciar sesión, y toca «Recibido» ---------- */
function atLinkArranque(){let t="";try{t=new URLSearchParams(location.search).get("tira")||""}catch(e){}if(!/^[0-9a-f]{40}$/.test(t))return false;atLinkVer(t);return true}
async function atLinkVer(t){const ap=document.getElementById("app");document.body.classList.add("atlink");
  const pag=c=>{ap.innerHTML=`<header class="ods-cab"><div class="ods-cabi"><span class="lx-logo"><img src="${esc(MARCA_HZ)}" alt="Puduhue"></span></div><p class="ods-st">Ordeña</p><h1 class="ods-h1">Tira de antibiótico</h1></header><main class="wrap ods atl">${c}</main>`};
  const pide=async(m)=>{const r=await fetch(WORKER+(m?"/ord/tira/recibido":"/ord/tira/ver?t="+t),m?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({t})}:{}),j=await r.json();if(!r.ok){const e=new Error(j.error||"error");e.st=r.status;throw e}return j.aviso};
  const ver=a=>{const T=a.tira,p=T.res==="pos",mal=a.tipo==="positiva",f=(x,y)=>`<div><dt>${x}</dt><dd>${esc(y)}</dd></div>`;
    pag(`<section class="card"><div class="at-res ${mal?"mal":"av"}" role="status"><b>${esc(p?`${T.posible?"Posible positiva":"Positiva"} a ${ordTiraA(T.pos)}`:"Por revisar")}</b><span>${esc(a.texto)}</span></div>${a.prueba?`<p class="at-kit"><b>Es una prueba.</b> No corresponde a ninguna sala.</p>`:""}
      <dl class="atl-d">${f("Sala",a.sala)}${f("Turno",`${fmtD(a.fecha)} · ${a.turno}${a.horaLectura?" · "+a.horaLectura:""}`)}${f("Kit",ORD_TIRA_KIT[T.kit])}${f("Quién leyó",T.por==="persona"?`Marcada a mano${T.app==="pos"?" (la app leyó positiva)":" (la app no la pudo leer)"}`:"La app, con la foto")}${f("Control hecho por",a.quien||"–")}${a.obs?f("Qué se hizo",a.obs):""}</dl>
      ${a.recibido?`<div class="at-av ok"><b>${esc(a.recibido.nombre)} confirmó a las ${esc(atHora(a.recibido.hora))}.</b> El aviso ya no se repite.</div>`:`<button class="btn pri atl-ok" id="atlOk">Recibido</button><p class="at-kit">${mal?"El aviso se repite hasta que alguien toque «Recibido».":""}</p>`}
      ${a.foto?`<img class="atl-f" alt="Foto de la tira" src="${esc(WORKER+"/ord/tira/foto?t="+t)}">`:""}</section><p class="note ods-ver"><a href="./">Abrir Puduhue Terreno</a></p>`);
    const b=document.getElementById("atlOk");if(b)b.onclick=async()=>{b.disabled=true;b.textContent="Confirmando…";try{ver(await pide(true))}catch(e){b.disabled=false;b.textContent="Recibido";toast("No se pudo confirmar. Revisa la señal e inténtalo de nuevo.",5000)}}};
  pag(`<div class="info">Cargando el aviso…</div>`);
  try{ver(await pide())}catch(e){pag(`<div class="info odn-err">${e.st===404?"Este aviso ya no existe.":"No se pudo cargar el aviso. Revisa la señal."}</div><div class="btns"><button class="btn pri" id="atlRe">Reintentar</button><a class="btn" href="./">Abrir Puduhue Terreno</a></div>`);document.getElementById("atlRe").onclick=()=>atLinkVer(t)}}
(window.MODV=window.MODV||{})["tiras"]="302";
window.MOD_TIRAS=true;

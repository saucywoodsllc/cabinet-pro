
function openBuilder() {
  app.innerHTML = `
  <button class="back" onclick="home()">← Home</button>
  <div class="panel">
  <h2>Complete Cabinet Builder</h2>
  <small>SAUCY WOODS • PROFESSIONAL CONSTRUCTION</small>

  ${select('cbType','Cabinet type',[
    ['base','Base Cabinet'],
    ['upper','Upper Cabinet'],
    ['tall','Tall Cabinet']
  ])}

  ${select('cbStyle','Construction style',[
    ['face','Face Frame'],
    ['frameless','Frameless']
  ])}

  ${field('cbW','Outside box width','36')}
  ${field('cbH','Box height excluding toe kick','30')}
  ${field('cbD','Box depth including back, excluding face frame','23 1/4')}
  ${field('cbT','Actual plywood thickness','3/4')}
  ${field('cbB','Back panel thickness','1/4')}

  ${select('cbBack','Back construction',[
    ['dado','Recessed and dadoed'],
    ['applied','Applied back']
  ])}

  ${field('cbRecess','Back recess from rear edge','1/2')}
  ${field('cbBD','Back dado depth','1/4')}
  ${field('cbDado','Bottom dado depth (0 for butt joint)','1/4')}

  ${select('cbTop','Top construction',[
    ['stretchers','Front and rear stretchers'],
    ['solid','Solid top']
  ])}

  ${field('cbStretch','Stretcher width','4')}
  ${field('cbShelves','Number of adjustable shelves','1')}
  ${field('cbClear','Total shelf width clearance','1/8')}
  ${field('cbShelfGap','Shelf front setback','3/4')}

  ${select('cbToeType','Toe kick construction',[
    ['separate','Separate platform'],
    ['none','No toe kick']
  ])}

  ${field('cbToe','Toe kick height','4')}
  ${field('cbSetback','Toe kick front setback','3')}

  <h2>Face Frame</h2>
  <small>Ignored when frameless is selected.</small>

  ${field('cbLeft','Left stile width','1 1/2')}
  ${field('cbRight','Right stile width','1 1/2')}
  ${field('cbTR','Top rail width','1 1/2')}
  ${field('cbBR','Bottom rail width','1 1/2')}
  ${field('cbFT','Face frame thickness','3/4')}

  <button class="action" onclick="calculateBuilder()">
  Generate Cabinet & Cut List
  </button>

  <div class="result" id="cbResult">
  Enter your cabinet dimensions.
  </div>
  </div>`;

  document.getElementById('cbType').onchange = function(){
    let presets = {
      base:['30','23 1/4','4','stretchers','separate'],
      upper:['30','12','0','solid','none'],
      tall:['84','23 1/4','4','solid','separate']
    };
    let p = presets[this.value];
    ['cbH','cbD','cbToe','cbTop','cbToeType']
    .forEach((id,i)=>{
      document.getElementById(id).value=p[i];
    });
  };
}

function bf16(v){
  let k=Math.round(v*16);
  let a=Math.floor(k/16);
  let b=k%16;
  let d=16;
  while(b && b%2===0){
    b/=2;
    d/=2;
  }
  return (a||!b?a:'')+
  (b?(a?' ':'')+b+'/'+d:'')+'"';
}

function calculateBuilder(){
  let result=document.getElementById('cbResult');

  try{
    const val=id=>document.getElementById(id).value;

    let W=n('cbW');
    let H=n('cbH');
    let D=n('cbD');
    let T=n('cbT');
    let B=n('cbB');
    let A=n('cbDado');
    let S=n('cbShelves');
    let C=n('cbClear');
    let G=n('cbShelfGap');

    positive(W,H,D,T,B);
    nonnegative(A,S,C,G);

    if(!Number.isInteger(S))
      throw Error('Shelf quantity must be a whole number.');

    if(A>=T)
      throw Error('Bottom dado must be shallower than plywood thickness.');

    let IW=W-2*T;
    positive(IW,H-2*T);

    let recessed=val('cbBack')==='dado';
    let R=recessed?n('cbRecess'):0;
    let BD=recessed?n('cbBD'):0;

    nonnegative(R,BD);

    if(recessed && (BD<=0 || BD>=T))
      throw Error('Back dado depth must be greater than zero and less than plywood thickness.');

    let sideDepth=recessed?D:D-B;
    let insideDepth=D-R-B;

    positive(sideDepth,insideDepth);

    let face=val('cbStyle')==='face';
    let FT=face?n('cbFT'):0;

    if(face)positive(FT);

    let toe=val('cbToeType')==='separate'
      ?n('cbToe'):0;

    nonnegative(toe);

    let parts=[];

    function add(name,q,x,y,t){
      if(q===0)return;
      positive(x,y,t);
      parts.push({name,q,x,y,t});
    }

    add('Cabinet sides',2,H,sideDepth,T);

    add('Bottom panel',1,IW+2*A,insideDepth,T);

    if(val('cbTop')==='solid'){
      add('Top panel',1,IW,insideDepth,T);
    }else{
      let ST=n('cbStretch');
      positive(ST);
      if(2*ST>insideDepth)
        throw Error('Stretchers are too wide for this cabinet.');
      add('Top stretchers',2,IW,ST,T);
    }

    if(recessed){
      add('Recessed back',1,IW+2*BD,H,B);
    }else{
      add('Applied back',1,W,H,B);
    }

    add('Adjustable shelves',S,IW-C,insideDepth-G,T);

    let OW=IW;
    let OH=H-2*T;

    if(face){
      let L=n('cbLeft');
      let RR=n('cbRight');
      let TR=n('cbTR');
      let BR=n('cbBR');

      positive(L,RR,TR,BR);

      OW=W-L-RR;
      OH=H-TR-BR;

      positive(OW,OH);

      add('Left stile',1,H,L,FT);
      add('Right stile',1,H,RR,FT);
      add('Top rail',1,OW,TR,FT);
      add('Bottom rail',1,OW,BR,FT);
    }

    if(toe>0){
      let setback=n('cbSetback');
      nonnegative(setback);

      let TD=D-setback;
      positive(TD-2*T);

      add('Toe kick front/rear',2,W,toe,T);
      add('Toe kick ends',2,TD-2*T,toe,T);
    }

    let area=parts.reduce((sum,p)=>{
      return sum+p.q*p.x*p.y/144;
    },0);

    let rows=parts.map(p=>`
      <tr>
      <td style="padding:8px 3px">${p.name}</td>
      <td>${p.q}</td>
      <td>${bf16(p.x)} × ${bf16(p.y)}</td>
      <td>${bf16(p.t)}</td>
      </tr>
    `).join('');

    result.innerHTML=`
      <h2>Cabinet Summary</h2>
      ${builderDiagram(W,H,D,toe,S,face)}
      <hr>
      Overall width: ${bf16(W)}<br>
      Overall height: ${bf16(H+toe)}<br>
      Overall depth: ${bf16(D+FT)}<br>
      Interior width: ${bf16(IW)}<br>
      Front opening: ${bf16(OW)} × ${bf16(OH)}
      <hr>

      <h2>Complete Cut List</h2>

      <div style="overflow-x:auto">
      <table style="width:100%;font-size:13px;text-align:left;border-collapse:collapse">
      <thead>
      <tr>
      <th>Part</th>
      <th>Qty</th>
      <th>Cut Size</th>
      <th>Thick.</th>
      </tr>
      </thead>
      <tbody>${rows}</tbody>
      </table>
      </div>

      <hr>
      Total part surface area:<br>
      <strong>${area.toFixed(2)} sq ft</strong>

      <button class="action" onclick="window.print()">
      Print Cut List
      </button>

      <p><small>
      Dimensions displayed to nearest 1/16 inch.
      Recessed back uses full-height side grooves open at the ends.
      Bottom and top stop at the inside face of the back.
      Toe kick is a rectangular platform.
      Face frames are flush with the outside box edges.
      Material area includes hardwood parts and is not a sheet count.
      Verify all dimensions before cutting.
      </small></p>
    `;

  }catch(e){
    result.textContent=e.message;
  }
}

function builderDiagram(W,H,D,toe,S,face){
  let scale=Math.min(190/W,165/H);
  let w=W*scale;
  let h=H*scale;
  let x=(300-w)/2;
  let y=25;
  let base=toe*scale;
  let total=h+base+80;

  let shelves='';
  let shown=Math.min(S,20);

  for(let i=1;i<=shown;i++){
    let sy=y+h*i/(shown+1);
    shelves+=`
      <line x1="${x+6}" y1="${sy}"
      x2="${x+w-6}" y2="${sy}"
      stroke="#dfb784" stroke-width="3"/>
    `;
  }

  return `
  <svg viewBox="0 0 300 ${total}"
  style="width:100%;max-height:350px">

  <rect x="${x}" y="${y}"
  width="${w}" height="${h}"
  fill="#786044" stroke="#dfb784"/>

  <rect x="${x+6}" y="${y+6}"
  width="${Math.max(0,w-12)}"
  height="${Math.max(0,h-12)}"
  fill="#252720"/>

  ${shelves}

  ${face?`
  <rect x="${x+3}" y="${y+3}"
  width="${Math.max(0,w-6)}"
  height="${Math.max(0,h-6)}"
  fill="none" stroke="#dfb784"
  stroke-width="5"/>`:''}

  ${toe>0?`
  <rect x="${x}" y="${y+h}"
  width="${w}" height="${base}"
  fill="#504332" stroke="#dfb784"/>`:''}

  <g fill="#dfb784" font-size="11"
  text-anchor="middle">

  <text x="150" y="15">${bf16(W)} W</text>

  <text x="150" y="${y+h+base+20}">
  ${bf16(H+toe)} Overall Height
  </text>

  <text x="150" y="${y+h+base+37}">
  ${bf16(D)} Box Depth
  </text>

  </g>
  </svg>
  <small>Front elevation — schematic preview</small>`;
}

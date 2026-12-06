
function openDoorBuilder(){
  app.innerHTML=`
  <button class="back" onclick="home()">← Home</button>
  <div class="panel">

  <h2>Five-Piece Door Builder</h2>
  <small>FREUD 99-762 SHAKER SERIES • V1.0</small>

  ${select('fdMode','Measurement method',[
    ['finished','Finished door dimensions'],
    ['opening','Cabinet opening dimensions']
  ])}

  ${field('fdW','Width','18')}
  ${field('fdH','Height','30')}

  ${select('fdConfig','Doors per opening',[
    [1,'Single door'],
    [2,'Double doors']
  ])}

  ${field('fdOverlay','Outside overlay','3/4')}
  ${field('fdGap','Double door center gap','1/8')}
  ${field('fdQty','Number of identical doors or openings','1')}

  <h2>Frame Construction</h2>

  ${field('fdL','Left stile width','2 1/2')}
  ${field('fdR','Right stile width','2 1/2')}
  ${field('fdTop','Top rail width','2 1/2')}
  ${field('fdBottom','Bottom rail width','2 1/2')}
  ${field('fdStock','Finished hardwood thickness','3/4')}

  <h2>Freud Router Bit Settings</h2>

  ${field('fdTenon','Tenon length per end','7/16')}
  ${field('fdGroove','Measured panel groove depth','7/16')}
  ${field('fdGW','Measured groove width','1/4')}
  ${field('fdPT','Panel edge thickness','1/4')}

  ${select('fdMaterial','Panel material',[
    ['ply','Plywood'],
    ['mdf','MDF'],
    ['solid','Solid hardwood']
  ])}

  ${field('fdCX','Total panel width clearance','1/8')}
  ${field('fdCY','Total panel height clearance','1/8')}

  <small>Measure your actual routed test pieces.
  Groove depth and groove width are different measurements.</small>

  <h2>Material Cost</h2>

  ${select('fdRough','Nominal rough hardwood thickness',[
    [1,'4/4'],
    [1.25,'5/4'],
    [1.5,'6/4'],
    [2,'8/4']
  ])}

  ${field('fdPrice','Hardwood price per board foot ($)','8')}
  ${field('fdWaste','Hardwood waste allowance (%)','20')}
  ${field('fdPanelPrice','Panel material price per square foot ($)','3')}

  <button class="action" onclick="calculateDoorBuilder()">
  Generate Door & Cut List
  </button>

  <div class="result" id="fdResult">
  Enter your door measurements.
  </div>
  </div>`;
}

function doorFraction(v){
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

function calculateDoorBuilder(){

  let result=document.getElementById('fdResult');

  try{

    const val=id=>document.getElementById(id).value;
    const F=doorFraction;

    let W=n('fdW');
    let H=n('fdH');
    let Q=n('fdQty');

    positive(W,H,Q);

    if(!Number.isInteger(Q))
      throw Error('Quantity must be a whole number.');

    if(val('fdMode')==='opening'){

      let O=n('fdOverlay');
      let config=n('fdConfig');
      let gap=config===2?n('fdGap'):0;

      nonnegative(O,gap);

      W=(W+2*O-gap)/config;
      H=H+2*O;
      Q=Q*config;
    }

    let L=n('fdL');
    let R=n('fdR');
    let TR=n('fdTop');
    let BR=n('fdBottom');
    let ST=n('fdStock');

    let T=n('fdTenon');
    let G=n('fdGroove');
    let GW=n('fdGW');
    let PT=n('fdPT');

    let CX=n('fdCX');
    let CY=n('fdCY');

    positive(W,H,L,R,TR,BR,ST,T,G,GW,PT);
    nonnegative(CX,CY);

    if(ST<0.625 || ST>1.25)
      throw Error('Stock thickness must be between 5/8 and 1 1/4 inches for this preset.');

    if(GW<7/32 || GW>3/8)
      throw Error('Groove width must be between 7/32 and 3/8 inches for this preset.');

    if(GW>=ST)
      throw Error('Groove width must be less than stock thickness.');

    if(PT>GW)
      throw Error('Panel edge is too thick for the groove.');

    if(T>=Math.min(L,R))
      throw Error('Tenon length exceeds available stile width.');

    if(G>=Math.min(L,R,TR,BR))
      throw Error('Groove depth is too large.');

    if(CX>=2*G || CY>=2*G)
      throw Error('Panel clearance is too large to retain the panel.');

    let OW=W-L-R;
    let OH=H-TR-BR;

    positive(OW,OH);

    let railLength=OW+2*T;

    let panelW=OW+2*G-CX;
    let panelH=OH+2*G-CY;

    positive(railLength,panelW,panelH);

    let rough=n('fdRough');
    let price=n('fdPrice');
    let waste=n('fdWaste');
    let panelPrice=n('fdPanelPrice');

    positive(rough);
    nonnegative(price,waste,panelPrice);

    if(rough<ST)
      throw Error('Rough stock cannot be thinner than finished stock.');

    let bf=Q*rough*(
      H*L+
      H*R+
      railLength*TR+
      railLength*BR
    )/144;

    let totalBF=bf*(1+waste/100);
    let hardwoodCost=totalBF*price;

    let panelArea=Q*panelW*panelH/144;
    let panelCost=panelArea*panelPrice;

    let totalCost=hardwoodCost+panelCost;

    if(!Number.isFinite(totalCost))
      throw Error('Check your material cost inputs.');

    let parts=[
      ['Left stile',Q,H,L,ST],
      ['Right stile',Q,H,R,ST],
      ['Top rail',Q,railLength,TR,ST],
      ['Bottom rail',Q,railLength,BR,ST],
      ['Center panel',Q,panelW,panelH,PT]
    ];

    let rows=parts.map(p=>`
      <tr>
      <td style="padding:10px 3px">${p[0]}</td>
      <td>${p[1]}</td>
      <td>${F(p[2])} × ${F(p[3])}</td>
      <td>${F(p[4])}</td>
      </tr>
    `).join('');

    result.innerHTML=`

    <h2>Finished Door</h2>

    ${doorBuilderDiagram(W,H,L,R,TR,BR)}

    <hr>

    Finished width: ${F(W)}<br>
    Finished height: ${F(H)}<br>
    Door quantity: ${Q}<br>
    Total pieces: ${Q*5}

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

    <h2>Joinery Details</h2>

    Tenon per end: ${F(T)}<br>
    Total rail allowance: ${F(2*T)}<br>
    Rail shoulder length: ${F(OW)}<br>
    Panel groove depth: ${F(G)}<br>
    Visible panel opening:<br>
    ${F(OW)} × ${F(OH)}

    <hr>

    <h2>Material Estimate</h2>

    Hardwood before waste:<br>
    ${bf.toFixed(2)} BF<br>

    Hardwood including waste:<br>
    ${totalBF.toFixed(2)} BF<br>

    Hardwood cost: ${money(hardwoodCost)}<br>

    Panel area: ${panelArea.toFixed(2)} sq ft<br>

    Panel cost: ${money(panelCost)}<br>

    <hr>

    Estimated material cost:
    <div class="total">${money(totalCost)}</div>

    Material cost per door:<br>
    ${money(totalCost/Q)}

    <button class="action" onclick="window.print()">
    Print Door Cut List
    </button>

    <p><small>
    ${val('fdMaterial')==='solid'?
    'SOLID WOOD: Calculate seasonal wood movement before selecting panel clearances. Do not glue the floating panel into the frame. ':''}

    Measurements displayed to nearest 1/16 inch.
    Calculations retain full precision.
    Panel thickness refers to the edge entering the groove.
    Material estimates exclude labor, finish, tax,
    hardware and panel sheet waste.
    Verify router bit setup and test joints before cutting.
    </small></p>
    `;

  }catch(e){
    result.textContent=e.message;
  }
}

function doorBuilderDiagram(W,H,L,R,TR,BR){

  let scale=Math.min(210/W,220/H);

  let w=W*scale;
  let h=H*scale;

  let x=(300-w)/2;
  let y=30;

  let l=L*scale;
  let r=R*scale;
  let tr=TR*scale;
  let br=BR*scale;

  let pw=w-l-r;
  let ph=h-tr-br;

  return `
  <svg viewBox="0 0 300 ${h+75}"
  style="width:100%;max-height:380px">

  <rect x="${x}" y="${y}"
  width="${w}" height="${h}"
  fill="#ad895e" stroke="#dfb784"/>

  <rect x="${x+l}" y="${y+tr}"
  width="${pw}" height="${ph}"
  fill="#725437" stroke="#dfb784"/>

  <rect x="${x+l+Math.min(5,pw/4)}"
  y="${y+tr+Math.min(5,ph/4)}"
  width="${pw-2*Math.min(5,pw/4)}"
  height="${ph-2*Math.min(5,ph/4)}"
  fill="#94724b"/>

  <g stroke="#503a24" stroke-width="1">

  <line x1="${x+l}" y1="${y}"
  x2="${x+l}" y2="${y+tr}"/>

  <line x1="${x+w-r}" y1="${y}"
  x2="${x+w-r}" y2="${y+tr}"/>

  <line x1="${x+l}" y1="${y+h-br}"
  x2="${x+l}" y2="${y+h}"/>

  <line x1="${x+w-r}" y1="${y+h-br}"
  x2="${x+w-r}" y2="${y+h}"/>

  </g>

  <g fill="#dfb784" font-size="12"
  text-anchor="middle">

  <text x="150" y="18">
  ${doorFraction(W)} Width
  </text>

  <text x="150" y="${y+h+20}">
  ${doorFraction(H)} Height
  </text>

  </g>
  </svg>

  <small>Shaker door elevation — schematic profile</small>
  `;
}

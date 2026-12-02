// Preview never replaces the user's editable pose.
export function createStudioComparison({host,controls,onChange,describe}){
  const panel=document.createElement('section');panel.id='studioComparison';panel.setAttribute('aria-label','练习前后对比');
  const actions=document.createElement('div');actions.className='studio-actions';
  const before=document.createElement('button'),after=document.createElement('button');
  before.type=after.type='button';before.id='studioCompareBefore';after.id='studioCompareAfter';
  before.textContent='查看调整前';after.textContent='查看调整后';
  const status=document.createElement('p');status.id='studioCompareStatus';status.setAttribute('role','status');
  const detail=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ul');
  summary.textContent='本次调整了什么';list.id='studioCompareChanges';detail.append(summary,list);
  actions.append(before,after);panel.append(actions,status);host.after(panel);
  let prior=false,label='进入练习时的参考姿态',last='';
  function refresh(){
    before.setAttribute('aria-pressed',String(prior));after.setAttribute('aria-pressed',String(!prior));
    controls.inert=prior;document.getElementById('studioFocus').disabled=prior;
    status.textContent=prior?'正在查看调整前':' ';status.hidden=!prior;
    const rows=describe(),key=JSON.stringify(rows);
    if(key!==last){last=key;list.replaceChildren(...(rows.length?rows:['尚未调整。两种视图当前相同。']).map(text=>{
      const li=document.createElement('li');li.textContent=text;return li;
    }));summary.textContent=rows.length?'本次调整了什么（'+rows.length+' 项）':'本次调整了什么';}
  }
  function select(value){prior=value;refresh();onChange();}
  before.onclick=()=>select(true);after.onclick=()=>select(false);
  return {isBefore:()=>prior,select,refresh,reset(text){label=text||'进入练习时的参考姿态';prior=false;refresh();onChange();}};
}


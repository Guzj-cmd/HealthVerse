// Older bookmarks open the same player with record management disclosed.
const legacyRoutes=['#records','#memory','#experiment'];
function restoreSection(){
  if(legacyRoutes.includes(location.hash))document.getElementById('reflectionRecordsPanel').open=true;
}
restoreSection();
window.addEventListener('hashchange',restoreSection);
const reviewRoutes=['#reflection','#reflection-mine','#reflection-demo','#reflection-example',...legacyRoutes];
const syncAddress=()=>{
 const screen=document.querySelector('.view.active')?.dataset.screen;
 const hash = screen === 'body' ? (reviewRoutes.includes(location.hash)?location.hash:'#reflection') : screen === 'mine' ? '#settings' : '#' + (screen || 'sense');
 if(hash&&location.hash!==hash)history.replaceState(history.state,'',location.pathname+location.search+hash);
};
const addressObserver=new MutationObserver(syncAddress);
document.querySelectorAll('.view').forEach(view=>addressObserver.observe(view,{attributes:true,attributeFilter:['class']}));


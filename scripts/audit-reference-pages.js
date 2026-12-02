async page => {
 const root='http://localhost:8080/HealthVerse_Submission/',errors=[],pages=[],routes=[];
 page.on('pageerror',e=>errors.push(e.message));
 for(const name of ['index.jsp','index-clay.jsp','index-classic.jsp','index-paper.jsp','first-person.jsp','first-person-clay.jsp','first-person-classic.jsp','first-person-paper.jsp']){
  const response=await page.goto(root+'public/'+name+'?audit=reference4');
  await page.locator('body').waitFor();
  const result=await page.evaluate(()=>({font:getComputedStyle(document.body).fontFamily,theme:!!document.querySelector('link[href*=reference-system]'),bg:getComputedStyle(document.body).backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth+2}));
  pages.push({name,status:response.status(),...result});
 }
 for(const route of ['sense','reflection','studio','judgment','demonstration','firstperson']){
  await page.goto(root+'public/index-clay.jsp?audit='+route+'#'+route);
  await page.locator('.view.active').waitFor();
  if(route==='demonstration')await page.waitForFunction(()=>window.HealthVerseDemonstration?.snapshot().ready);
  if(route==='studio')await page.locator('#studioScene canvas').waitFor();
  await page.screenshot({path:'output/playwright/reference-audit-'+route+'.png',scale:'css'});
  routes.push(await page.evaluate(()=>({route:document.querySelector('.view.active')?.dataset.screen,overflow:document.documentElement.scrollWidth>innerWidth+2,oldName:document.body.innerText.includes('蓝蓝'),font:getComputedStyle(document.querySelector('.view.active')).fontFamily})));
 }
 const api=await page.request.get(root+'api/fairy-voice.jsp');
 await page.evaluate(data=>window.__referenceAudit=data,{pages,routes,errors,api:{status:api.status(),type:api.headers()['content-type']}});
}

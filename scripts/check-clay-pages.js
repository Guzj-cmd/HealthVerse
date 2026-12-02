async page => {
 const base='http://localhost:8080/HealthVerse_Submission/public/index-clay.jsp';
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const route of ['sense','reflection','studio','judgment','demonstration','firstperson']){
  await page.goto(base+'#'+route);await page.locator('.view.active').waitFor();
  await page.screenshot({path:'output/playwright/clay-checked-'+route+'.png'});
  console.log(JSON.stringify(await page.evaluate(()=>({route:location.hash,title:document.title,overflow:document.documentElement.scrollWidth>innerWidth,theme:[...document.styleSheets].some(s=>s.href?.includes('clay-theme'))}))));
 }
 await page.getByRole('button',{name:'进入全屏体验'}).click();
 const frame=page.frameLocator('iframe');await frame.getByRole('region',{name:'当前任务目标'}).waitFor({timeout:30000});
 console.log('First person: '+await frame.getByRole('region',{name:'当前任务目标'}).innerText());
 await page.screenshot({path:'output/playwright/clay-checked-fullscreen.png'});
 console.log('Runtime errors: '+JSON.stringify(errors));
 await frame.getByRole('button',{name:'返回栏目'}).click();
 await page.goto(base+'#demonstration');
}

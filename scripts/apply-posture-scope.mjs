import fs from 'node:fs';
import path from 'node:path';
import {renderWelcomeScene} from './welcome-scene.mjs';
const web = path.resolve(import.meta.dirname, '../src/main/webapp');
fs.copyFileSync(path.join(import.meta.dirname, 'clay-functional-overrides/public/index-clay.jsp'), path.join(web, 'public/index-clay.jsp'));
fs.copyFileSync(path.join(import.meta.dirname, 'clay-functional-overrides/public/welcome-clay.jsp'), path.join(web, 'public/welcome-clay.jsp'));
fs.writeFileSync(path.join(web, 'public/welcome-scene.svg'), renderWelcomeScene());
// Only the main entry plays the intro. Legacy links go straight to the workspace.
for (const name of ['index.jsp', 'index-classic.jsp', 'index-paper.jsp', 'first-person.jsp', 'first-person-clay.jsp', 'first-person-classic.jsp', 'first-person-paper.jsp']) {
  const target = name === 'index.jsp' ? 'welcome-clay.jsp' : 'index-clay.jsp';
  fs.writeFileSync(path.join(web, 'public', name), '<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>\n<jsp:forward page="'+target+'" />\n');
}

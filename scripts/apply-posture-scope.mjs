import fs from 'node:fs';
import path from 'node:path';
const web = path.resolve(import.meta.dirname, '../src/main/webapp');
fs.copyFileSync(path.join(import.meta.dirname, 'clay-functional-overrides/public/index-clay.jsp'), path.join(web, 'public/index-clay.jsp'));
// Retired public URLs resolve to the current workspace, without loading old features.
for (const name of ['index.jsp', 'index-classic.jsp', 'index-paper.jsp', 'first-person.jsp', 'first-person-clay.jsp', 'first-person-classic.jsp', 'first-person-paper.jsp']) {
  fs.writeFileSync(path.join(web, 'public', name), '<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>\n<jsp:forward page="index-clay.jsp" />\n');
}

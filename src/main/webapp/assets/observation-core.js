// Shared by the frame archive and the statistics pages. Durations are in seconds.
window.HealthVerseStats = (() => {
  function localDay(stamp) {
    const date = new Date(stamp);
    const two = value => String(value).padStart(2, '0');
    return [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join('-');
  }

  function addObservation(rows, id, source, stamp, time, posture) {
    const day = localDay(stamp);
    let row = rows.at(-1);
    if (!row || row.day !== day) {
      row = {id: id + ':' + day, day, source, module: 'posture', startedAt: stamp,
        seconds: 0, neutralSeconds: 0};
      rows.push(row);
    }
    row.endedAt = stamp;
    const upper = posture?.upper;
    const headOnly = source==='camera' && posture?.coverage==='head';
    const valid = headOnly || (posture?.coverage!=='partial' && upper?.label && upper.confidence >= (posture.confidenceThreshold ?? 0.8));
    const delta = time - row.previousTime;
    if (valid && row.previousTime != null && delta > 0 && delta <= 1.5) {
      row.seconds += delta;
      if (headOnly) {
        row.headSeconds=(row.headSeconds||0)+delta;
        if(Number.isFinite(posture.shoulderAngle)){
          row.shoulderSeconds=(row.shoulderSeconds||0)+delta;
          if(posture.shoulderAngle>=13)row.tiltedSeconds=(row.tiltedSeconds||0)+delta;
        }
      } else if (upper.label === 'TUP') row.neutralSeconds += delta;
    }
    row.previousTime = valid ? time : null;
  }

  function summarize(records) {
    const totals = {postureSeconds: 0, neutralSeconds: 0, liveSeconds: 0,
      headSeconds:0, trunkSeconds:0, shoulderSeconds:0, tiltedSeconds:0,
      fileSeconds: 0, workSeconds: 0, breaks: 0, sessions: 0};
    for (const record of records) {
      if (record.module === 'posture') {
        totals.postureSeconds += record.seconds;
        // Older summaries contain only confidently classified trunk frames.
        const head=Math.min(record.seconds,record.headSeconds||0);
        const shoulders=Math.min(head,record.shoulderSeconds||0);
        totals.headSeconds+=head;
        totals.shoulderSeconds+=shoulders;
        totals.tiltedSeconds+=Math.min(shoulders,record.tiltedSeconds||0);
        totals.trunkSeconds+=record.seconds-head;
        totals.neutralSeconds += Math.min(record.seconds-head, record.neutralSeconds || 0);
      }
      if (record.module === 'work') totals.workSeconds += record.seconds;
      if (record.module === 'break' && record.completed) totals.breaks++;
      if (record.module === 'posture' || record.module === 'distance') {
        totals.sessions++;
        if (record.source === 'camera') totals.liveSeconds += record.seconds;
        if (record.source === 'file') totals.fileSeconds += record.seconds;
      }
    }
    return totals;
  }

  // Match the original daily goal and completed-break scoring from 124313b.
  function dailyRanking(records, goal) {
    const groups = new Map();
    for (const row of records) {
      if (row.source !== 'camera' && !(row.module === 'break' && row.completed)) continue;
      if (!groups.has(row.day)) groups.set(row.day, []);
      groups.get(row.day).push(row);
    }
    return Array.from(groups, ([day, items]) => {
      const {liveSeconds, breaks} = summarize(items);
      const score = Math.round(Math.min(60, liveSeconds / goal) + Math.min(40, breaks * 10));
      return {day, liveSeconds, breaks, score};
    }).sort((a, b) => b.score - a.score || b.day.localeCompare(a.day));
  }

  return {localDay, addObservation, summarize, dailyRanking};
})();

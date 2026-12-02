// Activity is the user's choice. Room describes the physical setting for that activity.
export const activities = [
  {id:'writing', name:'写作业', room:'bedroom', form:'适度前倾型',
    recommended:'上身可自然直立或稍向前倾，前臂放在桌上，双脚找到支撑。',
    avoid:'留意趴在桌上、歪着头或低头过多的情况。'},
  {id:'reading', name:'阅读书籍', room:'library', form:'上肢支撑型',
    recommended:'把书抬到容易看清的位置，让头颈放松，背部可以靠住椅背。',
    avoid:'留意长时间低头，或眼睛越读越贴近书页的情况。'},
  {id:'computer', name:'使用电脑', room:'bedroom', form:'直立型',
    recommended:'让腰背获得支撑，放松肩膀，肘部自然弯曲，视线略向下看屏幕。',
    avoid:'留意持续向屏幕探头、耸肩，或身体向前够键盘的情况。'},
  {id:'phone', name:'使用手机', room:'bedroom', form:'上肢支撑型',
    recommended:'把手机适当抬高，手肘借助桌面或扶手获得支撑。',
    avoid:'留意把手机放在腿上、长时间大幅低头的情况。'},
  {id:'classroom', name:'上课听讲', room:'classroom', form:'直立型或支撑后仰型',
    recommended:'面向讲台，自然直立或稍稍后靠，双脚放稳。',
    avoid:'留意持续歪头或始终用同一只手托腮的情况。'},
  {id:'eating', name:'坐着吃饭', room:'dining', form:'适度前倾型',
    recommended:'坐到容易够到餐具的位置，进食时可以稍向前倾，肩颈放松。',
    avoid:'留意桌子太远，或低头贴近餐具、持续弓背的情况。'},
  {id:'chat', name:'休闲聊天', room:'lounge', form:'直立型或支撑后仰型',
    recommended:'身体转向交谈的人，可以自然后靠，让腰背获得支撑。',
    avoid:'留意长时间扭着腰说话，或手臂一直悬空的情况。'},
  {id:'rest', name:'短暂休息', room:'lounge', form:'支撑后仰型',
    recommended:'靠着椅背，放松肩颈和腰部。需要时换个姿势或起身活动。',
    avoid:'留意长时间滑坐，或头颈悬着、找不到支撑的情况。'}
];

export function getActivity(id) {
  return activities.find(activity => activity.id === id) || activities[0];
}

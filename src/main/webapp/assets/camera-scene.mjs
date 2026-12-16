// A scene describes framing. Device IDs are only chosen in camera settings.
export const scenes={
  laptop:{
    label:'笔记本自带摄像头',description:'正面拍到脸和双肩，观察头肩变化',icon:'laptop',
    title:'让脸和双肩都入镜',tip:'正对笔记本摄像头，手臂和下半身不必拍全。',
    detail:'可用实测视距校准屏幕距离，无需拍到屏幕。'
  },
  wide:{
    label:'其他摄像头全景拍摄',description:'拍到躯干和腿部，分析整体坐姿',icon:'camera',
    title:'让肩膀、髋部和腿脚入镜',tip:'将摄像头放远，至少拍到双肩和髋部。',
    detail:'拍全腿脚可分析下肢。侧拍时可标记书本或屏幕来校准视距。'
  },
  auto:{
    label:'根据画面自动判断',title:'按实际入镜范围检测',tip:'近拍请露出脸和双肩，全景请拍到髋部和腿脚。',
    detail:'可在「设置 → 摄像头」中指定拍摄场景和设备。'
  }
};

export function setScene(config,next){
  if(!Object.hasOwn(scenes,next)||next===config.cameraScene)return;
  const current=config.cameraScene||'auto';
  // Keep an explicit device choice for each setup without guessing hardware from its label.
  config.sceneDevices={...config.sceneDevices,[current]:config.device||''};
  config.device=config.sceneDevices[next]??(current==='auto'?config.device:'')??'';
  config.cameraScene=next;
}

export function showShoulders(scene,totals){
  if(!totals.trunkSeconds&&!totals.shoulderSeconds)return scene!=='wide';
  return totals.shoulderSeconds>0&&(!totals.trunkSeconds||scene==='laptop');
}

// Each optional answer has a visible purpose and an explicit skip consequence.
export const QUESTION_STEPS = [
  {label:'使用场景',title:'你通常怎样学习或工作？',intro:'所有问题都可以不回答。尺寸留空也能继续；之后可随时回来补充。',questions:[
    {key:'task',label:'主要面对什么？',options:[['screen','电脑屏幕'],['book','书本 / 纸面'],['both','两种都会用']],help:'用于预选距离检测的目标。',skip:'可在检测模块中再选目标。'},
    {key:'camera',label:'摄像头通常放在哪里？',options:[['screen','屏幕上沿附近，正对我'],['side','身体侧面，能拍到眼睛和桌面'],['other','其他位置 / 暂时不确定']],help:'正面方式适合屏幕参考，书本测距需要侧面视角。',skip:'进入测距后，按实际位置选择方式。'}
  ]},
  {label:'设备尺寸',title:'屏幕和阅读材料有多大？',intro:'请填写实际测量值。选择你会使用的物体即可，不需要把每种尺寸都填满。',questions:[
    {key:'screenWidth',label:'屏幕有效宽度 / 横向长度（厘米）',placeholder:'例如 31，不含边框',help:'量可显示区域的左边到右边。侧面画面能完整看到这条边时，可选它作为参照。',skip:'仍可用屏幕高度或其他参照物标定。'},
    {key:'screenHeight',label:'屏幕有效高度（厘米）',placeholder:'例如 20，不含边框',help:'量可显示区域的上边到下边，可作为侧面标定的竖直参照。',skip:'仍可选择其他已知长度标定。'},
    {key:'bookLength',label:'书本 / 纸张长边（厘米）',placeholder:'请实际测量',help:'量单页或封面的长边；标定时选择同一条边。',skip:'仍可用书本短边或尺子标定。'},
    {key:'bookWidth',label:'书本 / 纸张短边（厘米）',placeholder:'请实际测量',help:'量单页或封面的短边，不要把单页宽度当作摊开后的总宽度。',skip:'仍可用书本长边或尺子标定。'},
    {key:'referenceLength',label:'尺子 / 其他参照物长度（厘米）',placeholder:'填画面中准备标出的实际长度',help:'不必量整把尺子，只填写之后要标出的那一段长度。',skip:'没有其他已知尺寸时，侧面测距需补充参照。'}
  ]},
  {label:'测距校准',title:'为测距准备一组可用的信息',intro:'优先填写实测距离。头宽与相机参数是可选的粗估方式，单独填写头宽不能确定距离。',questions:[
    {key:'baselineDistance',label:'校准时眼睛到摄像头的实测距离（厘米）',placeholder:'用尺子量好后填写',help:'进入检测后会带入此数值；需要回到同一距离并采集画面，才会开始估算。',skip:'可在检测现场再测量和填写。'},
    {key:'headWidth',label:'头部宽度：颧骨两侧宽度（厘米）',placeholder:'量左右颧骨外侧的直线距离',help:'不含耳朵和头发，也不是头围。仅在同时提供相机水平视场角时，用于正面距离粗估。',skip:'仍可使用实测距离进行校准。'},
    {key:'cameraFov',label:'相机水平视场角（度，不知道可跳过）',placeholder:'仅填写设备给出的水平视场角',help:'必须对应当前画面，不是对角视场角；裁剪或变焦会使参数失效。不能确定就跳过，选择实测距离校准。',skip:'头宽粗估不可用，仍可使用实测校准。'}
  ]},
  {label:'距离范围',title:'你希望在什么距离范围内提醒？',intro:'这些是可调整的初始偏好，不是通用健康标准。跳过时使用页面标明的默认范围。',questions:[
    {key:'screenMin',label:'屏幕距离最小值（厘米）',help:'连续比此值更近时提醒。',skip:'使用默认最小值 40 厘米。'},
    {key:'screenMax',label:'屏幕距离最大值（厘米）',help:'连续比此值更远时提醒，需要大于最小值。',skip:'使用默认最大值 80 厘米。'},
    {key:'bookMin',label:'书本 / 其他物体距离最小值（厘米）',help:'侧面估算距离比此值更近时提醒。',skip:'使用默认最小值 25 厘米。'},
    {key:'bookMax',label:'书本 / 其他物体距离最大值（厘米）',help:'侧面估算距离比此值更远时提醒，需要大于最小值。',skip:'使用默认最大值 45 厘米。'}
  ]},
  {label:'提醒习惯',title:'你希望怎样安排提醒和休息？',intro:'只用于你的提醒节奏。跳过后仍能使用久坐计时，也可以在模块内修改本轮时间。',questions:[
    {key:'workMinutes',label:'连续坐多久提醒（分钟）',help:'由你确认坐下后开始手动计时。',skip:'使用默认 40 分钟。'},
    {key:'restMinutes',label:'每次休息计时（分钟）',help:'你点击开始休息后，使用此时长倒计时。',skip:'使用默认 2 分钟。'},
    {key:'postureDelay',label:'姿态持续多久再提示（秒）',help:'过滤短暂动作变化，持续达到此时长才提醒。',skip:'使用默认 5 秒。'},
    {key:'dailyGoal',label:'每天观察目标（分钟）',help:'用于个人每日榜的进度计算，达到目标后不因继续久坐加分。',skip:'使用默认 20 分钟。'}
  ]}
];

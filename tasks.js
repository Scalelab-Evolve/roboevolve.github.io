// Times belong to independent demonstrations, in seconds.
function recordingSeconds(task, renderer) {
  return renderer === 'isaac_rtx' ? task.seconds : task[renderer + 'Seconds'];
}

const tasks = [
  {
    id: 'pour_drink', en: 'Pour a drink', zh: '倒饮料', group: 'fluid', seconds: 13, runs: 5, lambdasimSeconds: 13, ovrtxSeconds: 13,
    comparison: { run: 5, modes: ['isaac_rtx', 'ovrtx', 'lambdasim'], poses: ['isaac_rtx', 'ovrtx', 'lambdasim'] },
    measuredFile: 'pour_drink_measured.mp4',
    // The first two volumes correspond to these frames. The last frame shows the completed task.
    checkpoints: [
      {
        time: 8.1, ml: 70.8, en: 'Pouring', zh: '倒入杯中',
        note: {
          en: 'The cup has not reached the target volume yet.',
          zh: '杯内液量还未达到目标。',
        },
      },
      {
        time: 10.9, ml: 244.8, en: 'Bottle raised', zh: '瓶底悬空',
        note: {
          en: 'The cup has enough liquid. The bottle is still above the table.',
          zh: '杯内液量已达标，瓶子仍悬在桌面上方。',
        },
      },
      {
        time: 12.5, en: 'Bottle returned', zh: '瓶子已放回',
        note: {
          en: 'The bottle is back on the table. The task passed.',
          zh: '瓶子已放回桌面，任务通过。',
        },
      },
    ],
    goal: {
      en: 'Fill the cup to the target level, then set the bottle upright near its starting point.',
      zh: '将饮料倒至目标量，再把瓶子直立放回原位附近。',
    },
  },
  {
    id: 'fold_cloth', en: 'Fold a shirt', zh: '叠衣服', group: 'cloth', seconds: 33, runs: 4, ovrtxSeconds: 31,
    comparison: { run: 4, modes: ['isaac_rtx', 'ovrtx'], poses: ['isaac_rtx', 'ovrtx', 'lambdasim'] },
    goal: {
      en: 'Fold the sleeves and hem into alignment, then release the shirt with both grippers.',
      zh: '双臂配合折好衣服，袖子与衣摆对齐后松开夹爪。',
    },
  },
  {
    id: 'autobio_transfer_tube', en: 'Transfer a test tube', zh: '移取试管', group: 'autobio', seconds: 28, runs: 4, mujocoSeconds: 28, ovrtxSeconds: 28,
    comparison: { run: 1, modes: ['isaac_rtx', 'ovrtx', 'mujoco'], poses: ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'] },
    goal: {
      en: 'Lower the test tube straight into the target slot and release it once seated.',
      zh: '把试管竖直插入目标孔位，放稳后松开夹爪。',
    },
  },
  {
    id: 'place_pizza_oven_mobile', en: 'Load a pizza into the oven', zh: '移动入炉', group: 'mobile', seconds: 67, runs: 4, ovrtxSeconds: 66, mujocoSeconds: 66,
    comparison: { run: 4, modes: ['isaac_rtx', 'ovrtx', 'mujoco'], poses: ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'] },
    goal: {
      en: 'Place the whole pan, including its handle, inside the upper oven and close the door.',
      zh: '将烤盘连同手柄送入上层炉腔，再关上炉门。',
    },
  },
  {
    id: 'autobio_screw_loose', en: 'Loosen a tube cap', zh: '拧松试管盖', group: 'autobio', seconds: 103, runs: 4, ovrtxSeconds: 140, mujocoSeconds: 144,
    comparison: { run: 4, modes: ['isaac_rtx', 'ovrtx', 'mujoco'], poses: ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'] },
    goal: {
      en: 'Unscrew the cap and lift it clear of the tube while keeping it in the gripper.',
      zh: '旋下管盖，用夹爪稳稳夹住并向上提起。',
    },
  },
  {
    id: 'put_object_cabinet', en: 'Put two objects in a drawer', zh: '双物入屉', group: 'tabletop', seconds: 43, runs: 5, ovrtxSeconds: 43, mujocoSeconds: 43,
    comparison: { run: 1, modes: ['isaac_rtx', 'ovrtx', 'mujoco'], poses: ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'] },
    goal: {
      en: 'Put both objects inside the lower drawer and slide it shut.',
      zh: '将两件物品放入下层抽屉，再推回抽屉。',
    },
  },
  {
    id: 'put_bottles_dustbin_mobile', en: 'Discard two bottles', zh: '双瓶投放', group: 'mobile', seconds: 25, runs: 4, mujocoSeconds: 25, ovrtxSeconds: 25, lambdasimSeconds: 26, lambdaReplay: true,
    comparison: { run: 1, modes: ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'], poses: ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'] },
    goal: {
      en: 'Drop both bottles fully inside the bin and bring the mobile base to a stop.',
      zh: '把两只瓶子都放入桶内，停稳移动底盘。',
    },
  },
  {
    id: 'open_laptop', en: 'Open a laptop', zh: '打开笔记本', group: 'tabletop', seconds: 37, runs: 3, mujocoSeconds: 36, ovrtxSeconds: 37,
    comparison: { run: 1, modes: ['isaac_rtx', 'ovrtx', 'mujoco'], poses: ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'] },
    goal: {
      en: 'Raise the screen to an upright position while keeping the base flat on the table.',
      zh: '将屏幕翻至直立，让底座保持平放在桌面上。',
    },
  },
  {
    id: 'open_microwave', en: 'Open the microwave', zh: '打开微波炉', group: 'tabletop', seconds: 23, runs: 3, mujocoSeconds: 38, ovrtxSeconds: 23, lambdasimSeconds: 23, lambdaReplay: true,
    comparison: { run: 1, modes: ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'], poses: ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'] },
    goal: {
      en: 'Pull the microwave door open far enough to reach inside.',
      zh: '拉开微波炉门，留出取放物品的空间。',
    },
  },
  {
    id: 'turn_switch', en: 'Flip a switch', zh: '拨动开关', group: 'tabletop', seconds: 4, runs: 3, mujocoSeconds: 4, ovrtxSeconds: 4,
    comparison: { run: 1, modes: ['isaac_rtx', 'ovrtx', 'mujoco'], poses: ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'] },
    goal: {
      en: 'Move the switch from its starting position to the other side.',
      zh: '将开关从初始位置拨向另一侧。',
    },
  },
];

const physicsByGroup = {
  tabletop: 'Newton MJWarp',
  mobile: 'Newton MJWarp',
  autobio: 'MuJoCo AutoBio',
  fluid: 'LambdaSim',
  cloth: 'LambdaSim',
};

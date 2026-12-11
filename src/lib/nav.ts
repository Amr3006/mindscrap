// History helpers so overlays close with the iOS back gesture.

export const push = () => history.pushState({ p: 1 }, '');
export const back = () => history.back();

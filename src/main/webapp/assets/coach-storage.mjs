// The opening and the workspace share the existing per-member settings.
export function readCoach(owner){
  const key='healthverse.coach.v1:'+(owner||'guest');
  for(const store of ['sessionStorage','localStorage']){
    try{
      const value=JSON.parse(window[store].getItem(key));
      if(value && typeof value==='object' && !Array.isArray(value))return value;
    }catch{}
  }
  return {};
}

export function writeCoach(owner,config){
  const key='healthverse.coach.v1:'+(owner||'guest');
  const value=JSON.stringify(config);
  try{
    localStorage.setItem(key,value);
    try{sessionStorage.removeItem(key)}catch{}
    return true;
  }catch{
    // Keep the answers across navigation when persistent storage is unavailable.
    try{sessionStorage.setItem(key,value)}catch{}
    return false;
  }
}

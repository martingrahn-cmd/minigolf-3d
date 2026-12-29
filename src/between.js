// Smooth motion between the physics steps.
//
// The physics runs in fixed steps of 1/120 s, the screen draws when it draws. A
// frame can fall on one step or three, so drawing the last step as it is makes the
// ball and the machines jerk even at a full frame rate. This draws the moment
// between the last two steps instead. Only the picture changes: the physics gets
// its own values back right after, so shots, replays and records are untouched.
//
// A source is `{get, keys, limit, when}`: `get()` returns the object the values
// live in (or null), and a value that moved more than `limit` in one step has
// jumped (a new hole, a return to the tee) and is drawn where it is. `when()` is
// compared too: a new phase is drawn at once.
export function createBetween(sources){
  const before=sources.map(()=>null);
  return {
    // Call before every physics step.
    remember(){
      sources.forEach((source,i)=>{
        const object=source.get();
        before[i]=object?{when:source.when?.(),values:source.keys.map(key=>object[key])}:null;
      });
    },
    // Runs `draw` with every value `alpha` (0–1) of the way from the step before to the last one.
    show(alpha,draw){
      const restore=[];
      sources.forEach((source,i)=>{
        const object=source.get(),old=before[i];
        if(!object||!old||old.when!==source.when?.())return;
        const live=source.keys.map(key=>object[key]);
        if(live.some((value,k)=>!(Math.abs(value-old.values[k])<=source.limit)))return;
        restore.push([object,source.keys,live]);
        source.keys.forEach((key,k)=>{object[key]=old.values[k]+(live[k]-old.values[k])*alpha});
      });
      try{draw()}finally{for(const [object,keys,live] of restore)keys.forEach((key,k)=>{object[key]=live[k]})}
    },
  };
}

// The time since the last frame, evened out. Browsers round it to a millisecond
// or so, 16 one frame and 17 the next; drawn as it is, that alone makes a roll
// uneven. Frames near the usual pace get that pace, and the little that differs is
// paid back over the next few, so no time is lost. A late frame counts in full.
export function createPace(){
  let usual=0,owed=0;
  return seconds=>{
    if(Math.abs(seconds-usual)>.003){usual=seconds;owed=0;return seconds}
    usual+=(seconds-usual)*.05;owed+=seconds-usual;
    const back=owed*.1;owed-=back;return usual+back;
  };
}

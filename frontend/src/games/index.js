import {dungeonSolo} from './dungeon.js';
import {watchSolo} from './duel-hud.js';
import {avatar} from '../ui/components.js';
import {user,page} from '../core/state.js';
import { studioSolo } from './studio-solo.js';
import { sentences } from './sentences.js';
import { session } from '../core/state.js';
import { detective } from './detective.js';
import { buzzer } from './buzzer.js';
import { tower } from './tower.js';
import { crossing } from './crossing.js';
import { runner } from './runner.js';
import { battle } from './battleship.js';
import { match } from './matching.js';
import { meteor } from './meteor.js';

export function play(){
 const active=session,view=document.getElementById('view');
 if(active.m==='dungeon'){dungeonSolo();return}
 watchSolo(active,view,()=>session===active&&page==='play',avatar(user));
 const m=session.m;if(m==='draw'||m==='taboo'){studioSolo();return}if(m==='detective'){detective();return}if(m==='buzzer'){buzzer();return}if(m==='tower'){tower();return}if(m==='crossing'){crossing();return}if(m==='runner'){runner();return}if(m==='battle'){battle();return}if(m==='sentences'){sentences();return}if(m==='blocks'){match();return}meteor()}

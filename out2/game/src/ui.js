// HUD wiring: stats, challenge panel, toolbar buttons, help overlay and
// the little toast that confirms what just happened.
export function createUI(game) {
  const $ = (id) => document.getElementById(id);
  const toastEl = $('toast');
  let toastTimer = 0;

  function toast(message) {
    toastEl.textContent = message;
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, 2200);
  }

  function setStats(parts, joints, score, best, fps, mode) {
    $('statParts').textContent = parts;
    $('statJoints').textContent = joints;
    $('statScore').textContent = score;
    $('statBest').textContent = best;
    $('statFps').textContent = `${fps} fps`;
    $('statMode').textContent = mode;
  }

  function setMode(mode) {
    const names = { select: 'Move', beam: 'Beam', block: 'Block', plank: 'Plank', ball: 'Ball', wheel: 'Wheel', pin: 'Pin joint', wrecker: 'Wrecker', bomb: 'Bomb', wind: 'Wind gust', erase: 'Erase', bridge: 'Bridge trial', tower: 'Tower trial', knockdown: 'Knockdown', free: 'Free play' };
    $('statMode').textContent = names[mode] || mode;
  }

  function setChallengeText(text, goal) {
    $('challengeText').textContent = text;
    $('challengeGoal').textContent = goal;
  }

  function setResult(message, kind) {
    const el = $('challengeResult');
    el.textContent = message;
    el.className = `result ${kind}`;
  }

  function bind() {
    document.querySelectorAll('#toolbar [data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => game.tools.setTool(btn.dataset.tool));
    });
    $('btnUndo').addEventListener('click', () => { game.registry.undo(); });
    $('btnClear').addEventListener('click', () => {
      game.registry.clearAll();
      game.challenges.resetArena();
      toast('Cleared');
    });
    $('btnQuake').addEventListener('click', () => game.tools.quake());
    $('btnHelp').addEventListener('click', () => { $('help').style.display = 'block'; });
    $('btnCloseHelp').addEventListener('click', () => { $('help').style.display = 'none'; });
    $('challengePick').addEventListener('change', (event) => {
      game.challenges.setChallenge(event.target.value);
    });
    $('challengeStart').addEventListener('click', () => game.challenges.start());
    $('challengeTest').addEventListener('click', () => game.challenges.test());
    $('challengeReset').addEventListener('click', () => {
      game.challenges.setChallenge(game.challenges.current);
      toast('Challenge reset');
    });
  }

  return { toast, setStats, setMode, setChallengeText, setResult, bind };
}

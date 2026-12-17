<script lang="ts">
  import E from '$lib/components/E.svelte';
  import { onMount } from 'svelte';
  import PackDownload from '$lib/components/PackDownload.svelte';
  import { ensureTemplates } from '$lib/content/packs.svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { ErrorType, ExerciseInstance, Unit } from '../../../../engine/types';
  import DragMatch from '$lib/components/DragMatch.svelte';
  import DragBoard from '$lib/components/DragBoard.svelte';
  import MazeBoard from '$lib/components/MazeBoard.svelte';
  import MemoryBoard from '$lib/components/MemoryBoard.svelte';
  import DiffBoard from '$lib/components/DiffBoard.svelte';
  import Confetti from '$lib/components/Confetti.svelte';
  import Gift from '$lib/components/Gift.svelte';
  import StarFly from '$lib/components/StarFly.svelte';
  import Figure from '$lib/components/Figure.svelte';
  import LottieOnce from '$lib/components/LottieOnce.svelte';
  import Pose from '$lib/components/Pose.svelte';
  import Mascot from '$lib/components/Mascot.svelte';
  import { chosen, wornNow } from '../../../../engine/shop';
  import ShapeIcon from '$lib/components/ShapeIcon.svelte';
  import { activities, concepts, pointRule, templates } from '$lib/content';
  import { db, voiceShare } from '$lib/db';
  import { fanfare, level, oops, playSfx } from '$lib/fun';
  import FxBurst from '$lib/components/FxBurst.svelte';
  import { childRewards } from '$lib/stars';
  import { childJourney } from '$lib/levels';
  import { ageMode } from '../../../../engine/ageMode';
  import { endlessActivity, endlessId, endlessLevel, endlessLevelOf, endlessSubject, isEndless, schoolPool } from '$lib/endless';
  import { quietFor, setTrack } from '$lib/music';
  import { BRAND, petName } from '$lib/pet';
  import BodyPicture from '$lib/components/BodyPicture.svelte';
  import { BODY_PARTS } from '$lib/bodyParts';
  import { needed } from '../../../../engine/journey';
  import { freshest } from '../../../../engine/variety';
  import { t, themedKey } from '$lib/i18n';
  import { echo, speak } from '$lib/speech';
  import { isVoiceTurn, matchSpoken } from '../../../../engine/voiceTurn';
  import type { Attempt } from '../../../../engine/types';
  import { pickTemplate, weakKeys, WEAK_ITEM_SHARE } from '../../../../engine/weakTemplate';
  import { ruleAt } from '../../../../engine/points';
  import { firstAttempts } from '../../../../engine/instances';
  import { canRecognizeLang, listen } from '$lib/recognition';
  import { exerciseKey, generate, parseNumber, solutionVars, validate, view } from '../../../../modules';

  const endless = isEndless(page.params.activity);
  const endlessOf = endless ? endlessSubject(page.params.activity!) : undefined;
  let activity = $state.raw(endless ? endlessActivity(endlessLevelOf(page.params.activity!), undefined, endlessOf) : activities.find((a) => a.id === page.params.activity)) as (typeof activities)[number];
  const childId = page.params.id!;
  /** Choix des parents pour le cours d'anglais : tout en anglais, ou consignes en français. */
  let immersion = $state(true);
  /** Thème des énoncés choisi par un parent. */
  let interest = $state<string>();
  const english = activities.find((a) => a.id === page.params.activity)?.subject === 'english';
  const chinese = (activities.find((a) => a.id === page.params.activity)?.subject ?? endlessOf) === 'chinese';
  const lang = $derived<'en' | 'fr' | 'zh'>(chinese ? 'zh' : english && immersion ? 'en' : 'fr');
  const tr = (key: string, vars?: Record<string, string | number>) => t(key, vars, lang);
  const session = { id: crypto.randomUUID(), childId, startedAt: Date.now(), durationMs: 0 };

  let ready = $state(false);
  let score = $state(0);
  /** L'enfant ne voit qu'un compteur : les étoiles. Les points ne servent qu'à faire grandir la mascotte. */
  let stars = $state(0);
  let starFlash = $state(0);
  let tried = $state.raw<Attempt[]>([]);
  let best = $state(0);
  /** Dernière variation du score, affichée un instant. */
  let change = $state(0);
  /** Étoiles gagnées pendant cette séance. */
  let won = $state(0);
  /** Questions déjà réussies un jour : elles ne rapportent plus d'étoile. */
  let solved = $state.raw(new Set<string>());
  let levelAtStart = $state(0);
  let index = $state(0);
  let exercise = $state.raw<ExerciseInstance>();
  let instanceId = '';
  let shownAt = 0;
  let answer = $state('');
  let unit = $state<Unit>();
  /** Réponse en plusieurs étapes : une saisie par ligne ; `answer` en est la suite « v1,v2,… ». */
  let stepValues = $state<string[]>([]);
  function setStep(i: number, text: string) {
    stepValues[i] = text;
    const n = v?.steps?.length ?? 0;
    const nums = Array.from({ length: n }, (_, k) => parseNumber(stepValues[k] ?? ''));
    answer = nums.every((x) => !Number.isNaN(x)) ? nums.join(',') : '';
    feedback = null;
  }
  let hints = $state(0);
  let wrongs = $state(0);
  let feedback = $state<'correct' | ErrorType | null>(null);
  let byParent = $state(false);
  /** Segment « voix seule » : écran de repos, l'enfant répond en parlant. */
  let share = $state(0);
  let voiceTurn = $state(false);
  let listening = $state(false);
  let misheard = $state(0);
  let vstatus = $state('');
  let byVoice = false;
  let stopListen: (() => void) | undefined;
  let saving = $state(false);
  let advance: ReturnType<typeof setTimeout> | undefined;
  /** Questions déjà vues (les 10 dernières) : on peut les revoir et y répondre à nouveau, sans points, étoiles ni statistiques. */
  let past = $state.raw<{ exercise: ExerciseInstance; instanceId: string }[]>([]);
  let viewing = $state<number | null>(null);
  let parked: { exercise: ExerciseInstance; instanceId: string; done: boolean } | undefined;
  let skipPush = false;
  /** Laisse le temps de voir (et d'entendre) la réussite avant la question suivante. */
  const ADVANCE_MS = 3500;

  const config = $derived(templates.find((c) => c.id === exercise?.templateId));
  const v = $derived(exercise && view(exercise));
  const prompt = $derived(v ? tr(themedKey(v.promptKey, interest, lang), v.params) : '');
  const done = $derived(!!activity && index >= activity.count);
  // Niveau réussi : après la fête, « Suivant » s'actionne tout seul.
  $effect(() => {
    if (!done || !activity || good < needed(activity.count)) return;
    const timer = setTimeout(() => (endless ? location.assign(forward) : goto(back)), 6000);
    return () => clearTimeout(timer);
  });
  const canCheck = $derived(!!v && (v.choices || v.cards || v.maze ? answer !== '' : v.steps ? answer !== '' : !Number.isNaN(parseNumber(answer)) && (!v.units?.length || !!unit)));
  const young = $derived(!!activity && activity.ageRange[1] <= 7);
  const back = `/enfant/${childId}`;
  let girl = $state(false);
  let pet = $state('Couyaya');
  /** Questions réussies dans cette activité, pour savoir si le niveau est passé. */
  let good = $state(0);
  /** Après un niveau sans fin : le suivant si celui-ci est réussi, sinon on le rejoue. */
  const forward = $derived(endless && activity ? `/enfant/${childId}/${endlessId(endlessLevelOf(activity.id) + (good >= needed(activity.count) ? 1 : 0), endlessOf)}` : back);
  let correctIds = new Set<string>();
  /** Exercices déjà posés (séances passées puis celle-ci), du plus ancien au plus récent. */
  let history: string[] = [];
  /** Premières réponses (anciennes puis de cette séance) : les types d'exercice souvent ratés reviennent plus souvent. */
  let worn = $state<string[]>([]);
  /** Effet visuel de bonne réponse choisi à la boutique (un compteur relance l'animation). */
  let fxKey = $state(0);
  const fxItem = $derived(chosen(worn, 'fx'));
  const fxEmoji = $derived(fxItem?.emoji);
  let calm = $state(false);
  let redo: Attempt | undefined;
  let redoId: string | undefined;
  let outcomes: { templateId: string; correct: boolean }[] = [];
  let keyed: { key: string; correct: boolean }[] = [];
  const seen = new Set<string>();
  let lastTemplate: string | undefined;
  /** Série de bonnes réponses du niveau et phrases de la mascotte déjà dites (quelques-unes par niveau, pas à chaque question). */
  let run = 0;
  let petSaid = 0;
  function petSays(key: string) {
    if (petSaid >= 3) return;
    petSaid++;
    setTimeout(() => speak(tr(key, { pet: BRAND }), undefined, young, lang), 1400);
  }
  /** Questions déjà posées aujourd'hui à cet enfant (toutes activités) : on évite de les reposer le même jour. */
  let today = new Set<string>();
  /** Rang de la dernière question à revoir reposée : on les espace d'au moins 3 questions. */
  let lastWeakAt = -99;

  /** Mots anglais à faire entendre : celui de la question, ou tous les mots à associer. */
  const foreignOf = (c: ReturnType<typeof view>) => c.foreign ?? (english && c.interaction === 'match' ? c.bins?.map((b) => b.label).filter(Boolean).join('. ') : undefined);

  function read() {
    const current = view(exercise!);
    const text = tr(themedKey(current.promptKey, interest, lang), current.params) + (current.say ? ` ${current.say}` : '');
    if (voiceTurn && current.choices) {
      const options = current.choices.map((c) => tr(c.label!)).join(`, ${tr('voice.or')} `);
      speak(`${tr('voice.intro')} ${text} ${options}`, foreignOf(current), young, lang);
    } else speak(text, foreignOf(current), young, lang);
  }

  /** Seules les questions à réponses écrites (texte ou nombre) se font à la voix. */
  const speakable = (e: ExerciseInstance) => {
    const c = view(e);
    return !c.say && !!c.choices?.length && c.interaction !== 'drag' && c.choices.every((x) => x.label && !BODY_PARTS[x.label]);
  };

  /** L'enfant a besoin de voir l'écran : c'est toujours permis. Deux fois de suite, plus de questions à la voix pour cette séance. */
  function peek(message?: string) {
    voiceTurn = false;
    countVoice('peeks');
    if (++peeks >= 2 && peeks * 2 >= turns) share = 0;
    if (message) speak(tr(message), undefined, young, lang);
  }
  let turns = 0;
  let peeks = 0;
  /** Compteurs gardés sur l'appareil (pas dans les données de l'enfant) pour que le parent voie si l'enfant regarde souvent. */
  function countVoice(key: 'turns' | 'peeks') {
    try {
      const name = `couyaya.voice.${childId}`;
      const stats = JSON.parse(localStorage.getItem(name) ?? '{}');
      stats[key] = (stats[key] ?? 0) + 1;
      localStorage.setItem(name, JSON.stringify(stats));
    } catch {
      /* stockage indisponible */
    }
  }

  async function holdToSpeak() {
    if (!v?.choices || listening || saving || feedback === 'correct') return;
    globalThis.speechSynthesis?.cancel();
    listening = true;
    const session = listen(lang === 'en' ? 'en-GB' : 'fr-FR', (st, d) => (vstatus = st === 'loading' ? `⏬ ${d ?? ''}` : st === 'thinking' ? '🧠…' : ''));
    stopListen = session.stop;
    // Garde-fou : si la reconnaissance ne répond pas (modèle qui ne charge pas, service muet), l'écran revient au lieu de bloquer l'enfant.
    const timeout = new Promise<{ text: string; error: string }>((r) => setTimeout(() => (session.stop(), r({ text: '', error: 'timeout' })), 25000));
    const { text, error } = await Promise.race([session.result, timeout]);
    listening = false;
    vstatus = '';
    // Le micro ne marche pas : on ne bloque pas l'enfant, l'écran revient tout de suite.
    if (error && error !== 'no-speech' && error !== 'aborted') return peek(error === 'switched' ? 'voice.switched' : 'voice.screen');
    const i = matchSpoken(text, v.choices.map((c) => tr(c.label!)));
    if (i === null) {
      // Après deux essais, l'écran revient pour ne pas bloquer l'enfant.
      if (++misheard >= 2) voiceTurn = false;
      speak(tr(voiceTurn ? 'voice.again' : 'voice.screen'), undefined, young, lang);
      return;
    }
    byVoice = true;
    choose(v.choices[i].id);
    byVoice = false;
    voiceTurn = false;
  }

  function load() {
    if (!activity || index >= activity.count) return;
    const id = pickTemplate(activity.templates, index, outcomes, Math.random(), lastTemplate);
    lastTemplate = id;
    const template = templates.find((c) => c.id === id)!;
    const draw = () => {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      return generate(template, activity.difficulty, seed, template.version);
    };
    // Une question précise souvent ratée revient de temps en temps (hors question vue juste avant).
    const weak = new Set(weakKeys(keyed));
    let next: ReturnType<typeof draw> | undefined;
    if (weak.size && index - lastWeakAt >= 3 && Math.random() < WEAK_ITEM_SHARE) {
      for (let i = 0; i < 80 && !next; i++) {
        const c = draw();
        const k = exerciseKey(c);
        if (weak.has(k) && !history.slice(-2).includes(k)) next = c;
      }
    }
    if (next) lastWeakAt = index;
    // Refaire exactement une question du cahier d'erreurs : même énoncé, même présentation (elle sera marquée résolue si réussie).
    if (redo) {
      next = redo.exercise;
      redo = undefined;
    }
    next ??= freshest(draw, (e) => view(e).key, history, 60, today);
    history.push(view(next).key);
    exercise = next;
    voiceTurn = share > 0 && speakable(next) && isVoiceTurn(index, share);
    if (voiceTurn) {
      turns++;
      countVoice('turns');
    }
    misheard = 0;
    instanceId = redoId ?? crypto.randomUUID();
    redoId = undefined;
    shownAt = Date.now();
    answer = '';
    stepValues = [];
    unit = undefined;
    hints = 0;
    wrongs = 0;
    feedback = null;
    change = 0;
    // La consigne est lue dès l'arrivée de chaque question.
    read();
  }

  let left = false;

  /** Les questions de ce niveau sont dans un paquet téléchargé à la demande ; si le réseau échoue, on attend que l'enfant (ou le parent) réessaie. */
  let retryNow: (() => void) | undefined;
  async function fetchPacks() {
    for (;;) {
      try {
        return await ensureTemplates(activity.templates);
      } catch {
        await new Promise<void>((r) => (retryNow = r));
      }
    }
  }

  onMount(() => {
    let timer: ReturnType<typeof setInterval>;
    let gone = false;
    let lastActive = Date.now();
    const touch = () => (lastActive = Date.now());
    (async () => {
      const [child, family] = await Promise.all([db.children.get(childId), db.family.get('family')]);
      if (gone) return;
      if (!activity || !child || !family) return goto('/');
      if (endless && (endlessOf || ageMode(child.birthYear) !== 'toddler')) {
        const level = endlessLevelOf(activity.id);
        activity = endlessActivity(level, schoolPool(child.birthYear, level, child.schoolLevel, child.subjects, endlessOf), endlessOf);
      }
      // Les petits (moins de 8 ans) gardent l'interface et les consignes en français : seul le mot appris est en anglais.
      immersion = child.englishImmersion ?? new Date().getFullYear() - child.birthYear >= 8;
      interest = child.interest;
      share = canRecognizeLang(lang === 'en' ? 'en-GB' : 'fr-FR') && 'speechSynthesis' in globalThis ? voiceShare(child) : 0;
      await fetchPacks();
      if (gone) return;
      ready = true;
      const past = await db.attempts.where({ childId }).sortBy('at');
      // Un niveau fermé ne s'ouvre pas non plus par son adresse.
      if (endless) {
        // Niveaux sans fin : on ne saute pas de niveau.
        if (endlessLevelOf(activity.id) > endlessLevel(past, endlessOf)) return goto(`/enfant/${childId}/${endlessId(endlessLevel(past, endlessOf), endlessOf)}`, { replaceState: true });
        setTrack(0);
      } else {
        const levels = childJourney(child.birthYear, past, child.schoolLevel, child.subjects).levels;
        const position = levels.findIndex((l) => l.activity.id === activity.id);
        if (!levels[position]?.open) return goto(back);
        setTrack(position);
      }
      girl = child.gender === 'girl';
      worn = wornNow(child.owned, child.worn);
      calm = !!child.reduceMotion;
      pet = petName(child);
      ({ points: score, best } = childRewards(past));
      tried = past;
      stars = childRewards(past).stars;
      levelAtStart = level(best);
      correctIds = new Set(past.filter((a) => a.activityId === activity.id && a.correct).map((a) => a.instanceId));
      good = correctIds.size;
      const midnight = new Date().setHours(0, 0, 0, 0);
      today = new Set(past.filter((a) => a.at >= midnight).map((a) => exerciseKey(a.exercise)));
      solved = new Set(past.filter((a) => a.correct).map((a) => exerciseKey(a.exercise)));
      for (const a of firstAttempts(past)) {
        seen.add(a.instanceId);
        outcomes.push({ templateId: a.exercise.templateId, correct: a.correct });
        keyed.push({ key: exerciseKey(a.exercise), correct: a.correct });
      }
      redo = past.find((a) => a.instanceId === page.url.searchParams.get('redo') && a.activityId === activity.id && !a.correct);
      redoId = redo?.instanceId;
      history = past.flatMap((a) => (activity.templates.includes(a.exercise.templateId) ? [exerciseKey(a.exercise)] : []));
      load();
      addEventListener('pointerdown', touch);
      addEventListener('keydown', touch);
      // Seul le temps actif compte : écran visible et interaction récente.
      timer = setInterval(() => {
        if (document.visibilityState !== 'visible' || Date.now() - lastActive > 120_000 || done) return;
        session.durationMs += 5000;
        db.sessions.put({ ...session });
      }, 5000);
    })();
    return () => {
      gone = true;
      left = true;
      clearInterval(timer);
      clearTimeout(advance);
      removeEventListener('pointerdown', touch);
      removeEventListener('keydown', touch);
      globalThis.speechSynthesis?.cancel();
    };
  });

  async function check() {
    if (!exercise || !activity || !config || saving || !canCheck) return;
    saving = true;
    const verdict = validate(exercise, answer, unit);
    if (viewing !== null) {
      // Revue d'une question passée : on corrige mais rien n'est enregistré (ni essai, ni points, ni étoile).
      feedback = verdict.correct ? 'correct' : verdict.errorType;
      if (verdict.correct) {
        playSfx(chosen(worn, 'sfx')?.id);
        if (!left) advance = setTimeout(stepOn, ADVANCE_MS);
      } else {
        wrongs++;
        oops();
        if (hints < config.hints) hint();
      }
      saving = false;
      return;
    }
    const row: Attempt = {
      id: crypto.randomUUID(),
      childId,
      conceptId: config.conceptId,
      activityId: activity.id,
      instanceId,
      exercise,
      mode: activity.mode,
      stage: activity.stage,
      difficulty: activity.difficulty,
      answer,
      unit,
      inputMethod: byVoice ? 'voice' : byParent ? 'parent' : 'tap',
      correct: verdict.correct,
      hintsUsed: hints,
      timeMs: Date.now() - shownAt,
      errorType: verdict.errorType,
      explanationScore: null,
      at: Date.now()
    };
    await db.attempts.add(row);
    tried = [...tried, row];
    const gained = childRewards(tried).stars - stars;
    if (gained > 0) starFlash = gained;
    stars += gained;
    // Le minuteur de jeu se met à jour tout de suite.
    dispatchEvent(new Event('couyaya:answer'));
    if (!seen.has(instanceId)) {
      seen.add(instanceId);
      outcomes.push({ templateId: exercise.templateId, correct: verdict.correct });
      keyed.push({ key: exerciseKey(exercise), correct: verdict.correct });
    }
    feedback = verdict.correct ? 'correct' : verdict.errorType;
    const before = score;
    const rule = ruleAt(pointRule, row.at);
    if (!verdict.correct) score = Math.max(0, score - rule.wrong);
    else if (!solved.has(exerciseKey(exercise))) score += rule.correct;
    change = score - before;
    best = Math.max(best, score);
    if (verdict.correct) {
      good = correctIds.add(instanceId).size;
      // Une étoile par question nouvelle ; refaire une question réussie n'en donne pas.
      const key = exerciseKey(exercise);
      if (!solved.has(key)) {
        solved = new Set(solved).add(key);
        won++;
      }
      playSfx(chosen(worn, 'sfx')?.id);
      fxKey++;
    }
    if (!verdict.correct) {
      wrongs++;
      run = 0;
      oops();
    }
    saving = false;
    const current = view(exercise);
    if (verdict.correct) {
      if (wrongs === 0 && hints === 0 && ++run === 5) petSays('pet.cheer.streak');
      else if (wrongs === 0 && hints === 0 && Math.random() < 0.25 && !english) petSays(`pet.praise.${1 + Math.floor(Math.random() * 10)}`);
      // En anglais, on réentend la bonne réponse pour la mémoriser.
      const chosen = current.choices?.find((c) => c.id === answer)?.label;
      if (english && chosen) speak(tr('play.correct'), echo(current.foreign, tr(chosen)), young, lang);
      else if (young) speak(tr('play.correct'), undefined, true, lang);
    } else if (hints < config.hints) {
      // En cas d'erreur, l'étape d'aide suivante arrive toute seule.
      hint();
    } else if (young || english) {
      speak(tr('error.other'), foreignOf(current), young, lang);
    }
    // La page a pu être quittée pendant l'enregistrement.
    // Un peu plus long en anglais, le temps de réentendre la réponse.
    // Le temps de regarder le schéma quand la réponse en a un.
    const picture = current.choices?.some((c) => c.label && BODY_PARTS[c.label]);
    const delay = english ? ADVANCE_MS + 1500 : picture ? ADVANCE_MS + 2500 : ADVANCE_MS;
    if (verdict.correct && !left) advance = setTimeout(next, delay);
  }

  function showPast(i: number) {
    clearTimeout(advance);
    exercise = past[i].exercise;
    instanceId = past[i].instanceId;
    viewing = i;
    resetQuestion();
    read();
  }
  function resetQuestion() {
    answer = '';
    stepValues = [];
    unit = undefined;
    hints = 0;
    wrongs = 0;
    feedback = null;
    change = 0;
    shownAt = Date.now();
  }
  /** Bouton « question précédente ». */
  function goBack() {
    if (!exercise) return;
    clearTimeout(advance);
    if (viewing === null) {
      const done = feedback === 'correct';
      parked = { exercise, instanceId, done };
      if (done) {
        // La question qu'on vient de réussir devient la plus récente de la liste ; next() ne la rajoutera pas une 2e fois.
        past = [...past, { exercise, instanceId }].slice(-10);
        skipPush = true;
      }
      if (!past.length) return void (parked = undefined);
      showPast(past.length - 1);
    } else if (viewing > 0) showPast(viewing - 1);
  }
  /** Question suivante d'une revue, ou retour à la question en cours. */
  function stepOn() {
    if (viewing !== null && viewing + 1 < past.length) return showPast(viewing + 1);
    leaveReplay();
  }
  function leaveReplay() {
    clearTimeout(advance);
    const back = parked;
    viewing = null;
    parked = undefined;
    if (!back) return;
    if (back.done) return next();
    exercise = back.exercise;
    instanceId = back.instanceId;
    resetQuestion();
    read();
  }
  const step = () => (viewing !== null ? stepOn() : next());

  function next() {
    clearTimeout(advance);
    if (exercise && !skipPush) past = [...past, { exercise, instanceId }].slice(-10);
    skipPush = false;
    index++;
    // Niveau réussi : la grande fête.
    if (activity && index >= activity.count && good >= needed(activity.count)) {
      quietFor(4000);
      fanfare();
      petSaid = 0;
      petSays('pet.cheer.done');
    }
    feedback = null;
    load();
  }

  const hintText = (n: number) => tr(`hint.${exercise!.templateId}.${n}`, exercise!.params);

  function hint() {
    hints++;
    // L'anglais est rejoué après l'aide, sans dévoiler la réponse.
    speak(hintText(hints), english ? foreignOf(view(exercise!)) : undefined, young, lang);
  }

  /** Toucher une réponse suffit : elle est vérifiée aussitôt. */
  function choose(id: string, again = false) {
    // Ignore le double appui sur la même réponse fausse et les appuis pendant l'enregistrement
    // (sauf pour le glisser-déposer : les cartes sont revenues à leur place, on peut revalider).
    if (saving || feedback === 'correct' || (!again && feedback && answer === id)) return;
    answer = id;
    feedback = null;
    check();
  }
</script>

{#if activity}<div class="subjectbg" aria-hidden="true" style:background-image="url(/bg/{activity.subject === 'emc' ? 'civics' : activity.subject}.webp)"></div>{/if}
{#if !ready}<p style="text-align:center"><Pose pose="loading" size={150} /></p><PackDownload onretry={() => retryNow?.()} />{/if}

<!-- Une seule ligne en haut pour que la question et les réponses tiennent à l'écran. -->
<div class="row head">
  <a class="button" href={back}>← {tr('back')}</a>
  {#key fxKey}{#if fxKey && fxEmoji}<FxBurst emoji={fxEmoji} img={fxItem?.img} />{/if}{/key}
  {#if ready && activity}<h1>{endless ? `🚀 ${tr("endless.title")}` : tr(`act.${activity.id}`)}</h1>{/if}
</div>

{#if ready && activity}
  {#if done}
    <div class="card tile">
      {#if level(best) > levelAtStart}<div class="burst"><LottieOnce name="level-up" size={260} {calm} /></div>
      {:else if good >= needed(activity.count)}<div class="burst"><LottieOnce name="chest-open" size={200} {calm} /></div>{/if}
      <div class:evolve={level(best) > levelAtStart}>
        {#if level(best) > levelAtStart}<Mascot level={level(best)} size={180} happy {girl} worn={worn} />{:else}<Pose pose="celebrate" size={190} level={level(best)} {girl} />{/if}
      </div>
      <Gift />
      <p><E t="🎉" /> {tr('play.done')}</p>
      <p style="font-size:2rem"><E t={'⭐'.repeat(won)} /></p>
      <p>{won > 0 ? tr('play.won', { n: won }) : tr('play.nostar')}</p>
      {#if activity && good < needed(activity.count)}<p class="notice">{tr('play.again', { n: needed(activity.count) })}</p>{/if}
      {#if level(best) > levelAtStart}<p class="pop" style="font-size:1.6rem"><E t="🚀" /> {tr('play.levelup', { n: level(best), pet })}</p>{/if}
    </div>
    <Confetti big={!!activity && good >= needed(activity.count)} />
    {#if endless}
      <a class="button primary" href={forward} data-sveltekit-reload>{tr(good >= needed(activity.count) ? 'endless.next' : 'endless.retry')}</a>
      <a class="button" href={back}>{tr('back')}</a>
    {:else}
      <a class="button primary" href={back}>{tr('play.next')}</a>
    {/if}
  {:else if exercise && v}
    <div class="row" style="justify-content:space-between">
      <div>
        <p class="small">{tr('play.question', { n: index + 1, total: activity.count })} · {endless ? tr('endless.level', { n: endlessLevelOf(activity.id) }) : tr(`diff.${activity.difficulty}`)}</p>
        <p aria-hidden="true">
          {#each { length: activity.count } as _, i (i)}<span style="margin-right:0.3rem">{i < index || (i === index && feedback === 'correct') ? '🌟' : i === index ? '🔵' : '⚪'}</span>{/each}
        </p>
      </div>
      <div class="score" aria-label={t('stars.count', { n: stars })}>
        <E t="⭐" /> {stars}
        {#key `${stars}`}
          {#if starFlash}<span class="delta">+{starFlash}</span>{/if}
        {/key}
      </div>
      {#key `${feedback}:${hints > 0}`}
        {#if young}<Pose pose={feedback === 'correct' ? 'baby-clap' : feedback ? 'baby-wave' : 'baby-point'} size={88} level={level(best)} {girl} />
        {:else if feedback === 'correct'}<Pose pose="happy" size={78} level={level(best)} {girl} />
        {:else if feedback}<Pose pose="oops" size={78} level={level(best)} {girl} />
        {:else if hints > 0}<Pose pose="thinking" size={78} level={level(best)} {girl} />
        {:else}<Mascot {girl} level={level(best)} size={64} {worn} />{/if}
      {/key}
    </div>
    {#if feedback === 'correct'}
      <StarFly />
      <span class="tick"><LottieOnce name="correct" size={96} {calm} /></span>
      <Confetti />
      <span class="cheer" aria-hidden="true"><E t={['🎉', '🌟', '🥳', '🦄', '🚀', '🏅'][index % 6]} /></span>
    {/if}
    {#if voiceTurn}
      <div class="rest" role="dialog" aria-label={tr('voice.title')}>
        <p class="moon" aria-hidden="true"><E t="🌙" /></p>
        <p>{tr('voice.rest')}</p>
        <p class="row">
          <button onclick={read}><E t="🔊" /> {tr('play.listen')}</button>
          <button class="primary" onclick={() => (listening ? stopListen?.() : holdToSpeak())}
          >{listening ? `⏹️ ${tr('voice.listening')}` : `🎤 ${tr('voice.hold')}`}</button>
        </p>
        {#if vstatus}<p role="status">{vstatus}</p>{/if}
        <button class="peek" onclick={() => peek()}><E t="👀" /> {tr('voice.need')}</button>
      </div>
    {/if}
    {#key exercise}
    <div class="card slide {activity.subject}" class:shake={!!feedback && feedback !== 'correct'}>
      {#if solved.has(v.key) && feedback !== 'correct'}<div><span class="badge">✔️ {tr('play.already')}</span></div>{/if}
      <p><strong>{prompt}</strong></p>
      <button onclick={read}><E t="🔊" /> {tr('play.listen')}</button>
      <!-- Les longues suites d'images restent sur une ou deux lignes. -->
      {#if v.pic?.startsWith('/zh/')}<p class="picture"><img class="zhpic" src={v.pic} alt="" draggable="false" /></p>{:else if v.pic}<p class="picture" style:font-size={[...v.pic].length > 6 ? '3.5rem' : '5.5rem'}>{v.pic}</p>{/if}
      {#if v.foreign}
        <!-- Pour les plus jeunes le mot n'est qu'entendu : c'est l'écoute qu'on travaille. -->
        {#if !young && !v.listen}<p lang="en" style="font-size:1.6rem">{v.foreign}</p>{/if}
      {/if}
      {#if v.figure}<div class="figure"><Figure figure={v.figure} /></div>{/if}
      {#if v.apples}<p class="row bounce" style="font-size:4.5rem">{#each { length: v.apples } as _, i (i)}<span><E t="🍎" /></span>{/each}</p>{/if}

      {#if v.row}<p class="seq">{#each v.row as r, i (i)}<span><E t={r} /></span>{/each}<span class="slot">❓</span></p>{/if}
      {#if v.interaction === 'memory' && v.memory}
        <MemoryBoard cards={v.memory.cards} back={v.memory.back} onpick={(a) => choose(a, true)} {young} disabled={saving || feedback === 'correct'} />
      {:else if v.interaction === 'diff' && v.diff}
        <DiffBoard diff={v.diff} onpick={(a) => choose(a, true)} disabled={saving || feedback === 'correct'} />
      {:else if v.choices && v.interaction === 'drag' && v.target}
        <DragMatch target={v.target} choices={v.choices} onpick={choose} disabled={saving || feedback === 'correct'} />
      {:else if v.maze}
        <MazeBoard maze={v.maze} onpick={(a) => choose(a, true)} {feedback} {young} disabled={saving || feedback === 'correct'} />
      {:else if v.cards && (v.interaction === 'sort' || v.interaction === 'classify' || v.interaction === 'match')}
        <DragBoard mode={v.interaction} cards={v.cards} bins={v.bins} onsay={english ? (w) => speak(w, undefined, young, 'en') : undefined} onpick={(a) => choose(a, true)} {feedback} {young} {tr} disabled={saving || feedback === 'correct'} />
      {:else if v.choices}
        <div class="row bounce">
          {#each v.choices as c (c.id)}
            <button class:selected={answer === c.id} onclick={() => choose(c.id)} aria-label={c.label ? tr(c.label) : (c.shape ?? c.id)}>
              {#if c.pic}<span style="font-size:3.6rem"><E t={c.pic} /></span>
              {:else if c.shape}<ShapeIcon shape={c.shape} color={c.color!} />
              {:else if c.apples}<span style="font-size:3.2rem; max-width:14rem"><E t={'🍎'.repeat(c.apples)} /></span>
              {:else if c.rect}<span>
                  <svg width={c.rect.w * 22} height={c.rect.h * 22} aria-hidden="true"><rect width="100%" height="100%" fill="#cfe4dc" stroke="#2f6f5e" stroke-width="4" /></svg>
                  <br />{c.label}
                </span>
              {:else}
                {@const label = tr(c.label!)}
                <span style:font-size={[...label].length > 3 ? '1.5rem' : '4.5rem'}>{label}</span>
              {/if}
            </button>
          {/each}
        </div>
      {:else if v.steps}
        <div class="steps">
          {#each v.steps as label, i (i)}
            <p class="row"><span>{tr(label)}</span>
              <input inputmode="decimal" enterkeyhint={i === v.steps.length - 1 ? 'done' : 'next'} value={stepValues[i] ?? ''} oninput={(e) => setStep(i, e.currentTarget.value)} onkeydown={(e) => e.key === 'Enter' && canCheck && !saving && feedback === null && check()} disabled={feedback === 'correct'} size="6" aria-label={tr(label)} />
            </p>
          {/each}
        </div>
      {:else}
        <p class="row">
          <input inputmode="decimal" enterkeyhint="done" onkeydown={(e) => e.key === 'Enter' && canCheck && !saving && feedback === null && check()} bind:value={answer} oninput={() => (feedback = null)} disabled={feedback === 'correct'} size="6" aria-label="Réponse" />
          {#if v.units?.length}<span>{tr('play.unit')}</span>{/if}
          {#each v.units ?? [] as u (u)}
            <button class:selected={unit === u} disabled={feedback === 'correct'} onclick={() => ((unit = u), (feedback = null))}>{u}</button>
          {/each}
        </p>
      {/if}
    </div>
    {/key}

    <!-- Les mots du corps en images : la bonne réponse une fois trouvée, tous les mots avec l'aide. -->
    {@const words = (v.choices ?? []).filter((c) => c.label && BODY_PARTS[c.label] && (feedback === 'correct' ? c.id === answer : hints > 0))}
    {#if words.length}
      <div class="card row words pop">
        {#each words as c (c.id)}
          <figure><BodyPicture part={BODY_PARTS[c.label!]} /><figcaption>{tr(c.label!)}</figcaption></figure>
        {/each}
      </div>
    {/if}

    {#if hints > 0}
      <div class="notice" style="margin-top:1rem">
        <strong>🐤 {tr('help.title', { pet })}</strong>
        {#each { length: hints } as _, i (i)}<p class="slide"><b>{tr('help.step', { n: i + 1 })}</b> · {hintText(i + 1)}</p>{/each}
      </div>
    {/if}
    <!-- Solution rédigée pour les élèves lecteurs : après la réussite, ou quand tous les indices sont utilisés. -->
    {#if !young && config?.steps && (feedback === 'correct' || hints >= config.hints)}
      {@const vars = solutionVars(exercise!)}
      <details class="notice" style="margin-top:1rem">
        <summary><strong><E t="📖" /> {tr('solution.title')}</strong></summary>
        {#each { length: config.steps } as _, i (i)}<p><b>{tr('solution.step', { n: i + 1 })}</b> · {tr(`solution.${exercise!.templateId}.${i + 1}`, vars)}</p>{/each}
      </details>
    {/if}
    <p role="status">{#if feedback}<strong class="pop" style="display:inline-block; font-size:1.3rem">{feedback === 'correct' ? `✅ ${tr('play.correct')}` : tr(`error.${feedback}`)}</strong>{/if}</p>

    <p class="row foot" class:actions={!(v.choices || v.cards || v.maze || v.memory || v.diff) || feedback === 'correct'}>
      {#if feedback === 'correct'}
        <button class="primary" onclick={step}>{tr('play.next')} →</button>
      {:else}
        <!-- Le bouton ne sert qu'aux réponses à saisir : un nombre et son unité. -->
        {#if !(v.choices || v.cards || v.maze || v.memory || v.diff)}
          <button class="primary" onclick={check} disabled={!canCheck || saving || feedback !== null}>{tr('play.check')}</button>
        {/if}
        <button onclick={hint} disabled={hints >= (config?.hints ?? 0)}><E t="💡" /> {tr('play.hint')}</button>
        {#if wrongs >= 3}<button onclick={step}>{tr('play.skip')}</button>{/if}
      {/if}
    </p>
    {#if past.length || viewing !== null}
      <p class="row">
        {#if viewing !== null}<span class="small">🔁 {tr('play.replay')}</span>{/if}
        <button onclick={goBack} disabled={viewing === 0 || (viewing === null && !past.length && feedback !== 'correct')}>← {tr('play.prev')}</button>
        {#if viewing !== null}<button onclick={leaveReplay}>{tr('play.current')}</button>{/if}
      </p>
    {/if}
    {#if young}<label class="small"><input type="checkbox" bind:checked={byParent} style="min-height:auto" /> {tr('play.parent')}</label>{/if}
  {/if}
{/if}

<style>
  .zhpic { max-width: min(100%, 26rem); max-height: 18rem; border-radius: 1rem; object-fit: contain; }
  .seq { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; align-items: center; font-size: 3.4rem; margin: 0.4rem 0; }
  .seq .slot { background: #fff8; border: 3px dashed #7aa; border-radius: 1rem; padding: 0 0.5rem; }
  .burst { display: flex; justify-content: center; margin-bottom: -2rem; }
  .tick { position: fixed; right: 1rem; top: 5.5rem; z-index: 31; }
  /* Réponses : quatre couleurs de la charte, bord épais en bas. */
  .bounce > button { border-radius: 1.6rem; border-width: 4px; box-shadow: 0 7px 0 rgb(27 58 92 / 0.2); }
  .bounce > button:nth-child(4n + 1) { border-color: #7c5cff; }
  .bounce > button:nth-child(4n + 2) { border-color: var(--couyaya-turquoise); }
  .bounce > button:nth-child(4n + 3) { border-color: #ff8a3d; }
  .bounce > button:nth-child(4n + 4) { border-color: #ff6b9d; }
  .bounce > button.selected { border-color: var(--couyaya-turquoise); background: #e6faf7; box-shadow: 0 0 0 4px var(--couyaya-turquoise); }
  .subjectbg { position: fixed; inset: 0; z-index: -1; opacity: 0.32; background-size: cover; background-position: center; pointer-events: none; }
  .head { margin-bottom: 0.25rem; }
  .head h1 { margin: 0; font-size: 1.7rem; }
  .card p, .card + p, p.small, p[aria-hidden] { margin-block: 0.35rem; }
  .card { padding-block: 0.6rem; }
  .foot { justify-content: center; margin-block: 0.6rem; }
  /* Écran de repos : sombre, fixe, sans animation. */
  .rest { position: fixed; inset: 0; z-index: 50; display: grid; place-content: center; justify-items: center; gap: 1rem; background: #0e1226; color: #aab3d6; text-align: center; padding: 1rem; }
  .rest .peek { font-size: 1.15rem; padding: 0.9rem 1.6rem; margin-top: 0.8rem; background: #2c3560; color: #fff; }
  .rest button { background: #1b2140; color: #cfd6f5; border-color: #2c3560; box-shadow: none; }
  .moon { font-size: 6rem; opacity: 0.55; margin: 0; }
  .peek { font-size: 0.9rem; opacity: 0.8; }
</style>

import { FlexWidget, TextWidget, type ColorProp } from 'react-native-android-widget';
import type { Exercise, ExerciseSet, WorkoutDetail, WorkoutSummary } from '../api';
import { formatWeight } from '../format';
import { rowsThatFit, wc } from './colors';

export type ActiveState = {
  kind: 'active';
  workout: WorkoutDetail;
  /** The first exercise with sets left, and its next unchecked set; null once every set is done. */
  exercise: Exercise | null;
  set: ExerciseSet | null;
  setNumber: number;
  /** Every set of that exercise, shown as tappable boxes. */
  sets: ExerciseSet[];
  /** Shown in place of the current set while an action is being saved. */
  busy?: string;
  /** Finish was tapped once: the button shows red "Finish?" until the second tap (or it times out). */
  finishArmed?: boolean;
};

export type WorkoutWidgetState =
  { kind: 'loading' } | { kind: 'error' } | { kind: 'pick'; workouts: WorkoutSummary[] } | ActiveState;

type Props = { state: WorkoutWidgetState; height?: number; /** Draw time, for the live timer. */ now?: number };

type ButtonProps = { label: string; action: string; data?: Record<string, unknown>; color: ColorProp; flex?: number };

function Button({ label, action, data, color, flex = 1 }: ButtonProps) {
  return (
    <FlexWidget
      clickAction={action}
      clickActionData={data}
      accessibilityLabel={label}
      style={{
        flex,
        height: 50,
        borderRadius: 14,
        backgroundColor: color,
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 6,
      }}
    >
      <TextWidget text={label} style={{ fontSize: 16, fontWeight: '700', color: '#FFFFFF' }} />
    </FlexWidget>
  );
}

/** Home-screen widget: pick a workout to start, then check off its sets one at a time. */
export function WorkoutWidget({ state, height, now = 0 }: Props) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: wc.background,
        borderRadius: 24,
        padding: 14,
        flexDirection: 'column',
      }}
    >
      {state.kind === 'active' ? <Active {...state} now={now} /> : <Pick state={state} height={height} />}
    </FlexWidget>
  );
}

function Pick({ state, height }: Props) {
  const workouts = state.kind === 'pick' ? state.workouts : [];
  const max = rowsThatFit(height);
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
      <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: 'habits:///workouts' }} style={{ marginBottom: 10 }}>
        <TextWidget text="Workouts" style={{ fontSize: 20, fontWeight: '700', color: wc.text }} />
      </FlexWidget>
      {state.kind === 'loading' || state.kind === 'error' ? (
        <TextWidget
          text={state.kind === 'error' ? "Can't reach the server · tap to retry" : 'Loading…'}
          clickAction="REFRESH"
          style={{ fontSize: 16, color: wc.muted }}
        />
      ) : workouts.length === 0 ? (
        <TextWidget text="No workouts yet · add one in the app" style={{ fontSize: 16, color: wc.muted }} />
      ) : (
        workouts.slice(0, max).map((w) => (
          <FlexWidget
            key={w.id}
            style={{
              width: 'match_parent',
              height: 46,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: wc.surface,
              borderRadius: 14,
              paddingLeft: 12,
              paddingRight: 4,
              marginBottom: 6,
            }}
          >
            <FlexWidget
              clickAction="OPEN_URI"
              clickActionData={{ uri: `habits:///workouts/${w.id}` }}
              style={{ flex: 1 }}
            >
              <TextWidget
                text={w.name}
                maxLines={1}
                truncate="END"
                style={{ fontSize: 17, fontWeight: '600', color: wc.text }}
              />
            </FlexWidget>
            {w.setCount > 0 ? (
              <FlexWidget
                clickAction="START"
                clickActionData={{ id: w.id }}
                accessibilityLabel={`Start ${w.name}`}
                style={{
                  height: 36,
                  paddingHorizontal: 18,
                  borderRadius: 14,
                  backgroundColor: wc.accent,
                  justifyContent: 'center',
                }}
              >
                <TextWidget text="Start" style={{ fontSize: 15, fontWeight: '700', color: '#FFFFFF' }} />
              </FlexWidget>
            ) : null}
          </FlexWidget>
        ))
      )}
    </FlexWidget>
  );
}

function Active({ workout, exercise, set, sets, setNumber, busy, finishArmed, now }: ActiveState & { now: number }) {
  const paused = !!workout.activeSessionPausedAt;
  const total = workout.exercises.reduce((n, x) => n + x.setCount, 0);
  const done = workout.exercises.reduce((n, x) => n + x.completedSetCount, 0);

  return (
    <FlexWidget style={{ width: 'match_parent', height: 'match_parent', flexDirection: 'column' }}>
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: `habits:///workouts/${workout.id}` }}
        style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}
      >
        <FlexWidget style={{ flex: 1 }}>
          <TextWidget
            text={workout.name}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 18, fontWeight: '700', color: wc.text }}
          />
        </FlexWidget>
        <TextWidget
          text={paused ? 'Paused' : `${done}/${total} sets`}
          style={{ fontSize: 15, fontWeight: '700', color: paused ? wc.flame : wc.success }}
        />
      </FlexWidget>

      <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column', justifyContent: 'center' }}>
        {busy ? (
          <TextWidget text={busy} style={{ fontSize: 17, color: wc.muted }} />
        ) : exercise && set ? (
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: `habits:///workouts/exercises/${exercise.id}` }}
            style={{ width: 'match_parent', flexDirection: 'column' }}
          >
            <TextWidget
              text={exercise.name}
              maxLines={1}
              truncate="END"
              style={{ fontSize: 20, fontWeight: '800', color: wc.text }}
            />
            <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <LiveTimer workout={workout} now={now} />
              <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-end' }}>
                <TextWidget
                  text={`Set ${setNumber} of ${exercise.setCount}`}
                  style={{ fontSize: 18, fontWeight: '800', color: wc.accent }}
                />
                <TextWidget
                  text={`${set.reps} reps × ${formatWeight(set.weight)}`}
                  style={{ fontSize: 15, color: wc.muted }}
                />
              </FlexWidget>
            </FlexWidget>
          </FlexWidget>
        ) : null}
        {!busy && exercise && set ? <SetBoxes sets={sets} /> : null}
        {busy || (exercise && set) ? null : (
          <TextWidget text="Every set is done 🎉" style={{ fontSize: 20, fontWeight: '700', color: wc.success }} />
        )}
      </FlexWidget>

      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', marginLeft: -6 }}>
        {paused ? (
          <Button label="Resume" action="RESUME" data={{ id: workout.id }} color={wc.accent} />
        ) : set ? (
          <Button label="✓ Done" action="SET_DONE" data={{ setId: set.id }} color={wc.success} flex={2} />
        ) : null}
        {!paused && <Button label="Pause" action="PAUSE" data={{ id: workout.id }} color={wc.raised} />}
        <Button
          // Double tap to finish (handled in the widget task), so a stray tap can't end the workout.
          label={finishArmed ? 'Finish?' : 'Finish'}
          action="FINISH"
          data={{ id: workout.id }}
          color={finishArmed ? wc.danger : set ? wc.raised : wc.accent}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

/**
 * The workout's running time, ticking live on the home screen. The widget is a picture, so this draws an
 * invisible marker that our patched widget library swaps for a native Chronometer
 * (patches/react-native-android-widget+0.26.0.patch).
 */
function LiveTimer({ workout, now }: { workout: ActiveState['workout']; now: number }) {
  const started = workout.activeSessionStartedAt ? Date.parse(workout.activeSessionStartedAt) : now;
  const paused = workout.activeSessionPausedAt ? Date.parse(workout.activeSessionPausedAt) : null;
  const elapsed = Math.max(0, (paused ?? now) - started - workout.activeSessionPausedSeconds * 1000);
  const color = paused ? wc.flame : wc.text;
  return (
    <FlexWidget style={{ flex: 1, height: 40, justifyContent: 'center' }}>
      <TextWidget
        text={`CHRONO|${Math.round(elapsed)}|${paused ? 0 : 1}|${color}`}
        maxLines={1}
        style={{ fontSize: 32, color: '#00000000' }}
      />
    </FlexWidget>
  );
}

/** One box per set of the current exercise: tap to tick it off (or untick it). */
function SetBoxes({ sets }: { sets: ExerciseSet[] }) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', marginTop: 10 }}>
      {sets.slice(0, 8).map((s, i) => (
        <FlexWidget
          key={s.id}
          clickAction="SET_TOGGLE"
          clickActionData={{ setId: s.id, done: s.isCompleted }}
          accessibilityLabel={`Set ${i + 1}${s.isCompleted ? ', done' : ''}`}
          style={{
            flex: 1,
            height: 40,
            marginRight: i === Math.min(sets.length, 8) - 1 ? 0 : 6,
            borderRadius: 12,
            borderWidth: 2,
            borderColor: s.isCompleted ? wc.success : wc.raised,
            backgroundColor: s.isCompleted ? wc.success : wc.surface,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <TextWidget
            text={s.isCompleted ? '✓' : String(i + 1)}
            style={{ fontSize: 17, fontWeight: '800', color: s.isCompleted ? '#FFFFFF' : wc.text }}
          />
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

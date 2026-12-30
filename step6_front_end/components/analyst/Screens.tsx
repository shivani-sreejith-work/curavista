"use client";
// The analyst's screens in the demo, with real public numbers from the CDC
import { useAnswer, type Forecast, type ModelScore, type StateNow } from "@/lib/api";
import { Says } from "../shared/Says";
import { Tabs } from "../shared/Tabs";
import { TimeChart } from "../shared/TimeChart";
import { BeatTheModel } from "./BeatTheModel";
import { ReportingWarning, StateTitle, useChosen } from "./ChosenState";
import { Experiments, WithoutTest } from "./Experiments";
import { Landscape } from "./Landscape";
import { ModelRecord } from "./ModelRecord";
import { Reasons } from "./Reasons";
import { RiskWhatIf } from "./RiskWhatIf";
import { StateMap } from "./StateMap";
import { Target } from "./Target";
import { TimeMachine } from "./TimeMachine";

export const Accuracy = () => <><Says title="How close is the forecast?" text="The middle of the target is a perfect forecast" /><Tabs label="Accuracy" views={[["All models", <Contest />], ["Over time", <ModelRecord />]]} /></>;
export const Evidence = () => <><Says title="Did it really help?" text="Each figure is one of 100 people. Compare the two groups" /><Tabs label="Tests" views={[["Fair tests", <Experiments />], ["Without a fair test", <WithoutTest />], ["Try it yourself", <RiskWhatIf />]]} /></>;
export const LookBackScreen = () => <><Says title="Go back and check" text="Pick a past date and see if the forecast came true" /><Tabs label="Look back" views={[["Pick a date", <TimeMachine />], ["Beat the model", <BeatTheModel />]]} /></>;
export const States = () => <><Says title="How full will hospitals be?" text="Tap a state. Real numbers from the CDC" /><Tabs label="States" views={[["In 4 weeks", <OneState />], ["The past year in 3D", <Landscape />]]} /></>;

function Contest() {
  const { data = [] } = useAnswer<ModelScore[]>("/models");
  return <Target scores={data} used="lightgbm" note="Average miss in percentage points, on 13 past dates that weren’t used to choose the model." />;
}

function OneState() {
  const { place } = useChosen();
  const { data: states } = useAnswer<StateNow[]>("/states");
  const { data } = useAnswer<Forecast>(`/forecast/${place}?past_weeks=26`);
  const state = states?.find((s) => s.place === place);
  const past = data?.past.filter((w) => !w.low_reporting) ?? [], last = past.at(-1);
  return (
    <div className="split wide-left">
      <StateMap />
      <div>
        <StateTitle />
        {data && last && <TimeChart rows={[...past.slice(0, -1).map((w) => ({ week: w.week, past: w.occupancy })), { week: last.week, past: last.occupancy, next: last.occupancy, range: [last.occupancy, last.occupancy] as [number, number] }, ...data.future.map((w) => ({ week: w.week, next: w.forecast, range: [w.low, w.high] as [number, number] }))]} />}
        {state && <Reasons state={state} />}
        <ReportingWarning />
      </div>
    </div>
  );
}

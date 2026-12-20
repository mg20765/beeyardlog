import { useEffect, useState } from "react";
import "./App.css";
import Header from "./NavBar/Header.jsx";
import HiveDetailsSection from "./components/HiveDetailsSection.jsx";
import WeatherSection from "./components/WeatherSection.jsx";
import ConditionSection from "./components/ConditionSection.jsx";
import MiteCheckSection from "./components/MiteCheckSection.jsx";
import TreatmentsSection from "./components/TreatmentsSection.jsx";
import FeedingSection from "./components/FeedingSection.jsx";
import AdditionsSection from "./components/AdditionsSection.jsx";
import FoodStoresSection from "./components/FoodStoresSection.jsx";
import ExtractionSection from "./components/ExtractionSection.jsx";
import NotesSection from "./components/NotesSection.jsx";
import InspectionLog from "./components/InspectionLog.jsx";
import HiveStatusList from "./components/HiveStatusList.jsx";
import SeasonView from "./components/SeasonView.jsx";
import GearList from "./components/GearList.jsx";
import ExpiryDates, { ExpiryBanner } from "./components/ExpiryDates.jsx";
import ViewTabs from "./components/ViewTabs.jsx";
import BackupCard from "./components/BackupCard.jsx";
import UpdateBanner from "./components/UpdateBanner.jsx";
import TidyNames from "./components/TidyNames.jsx";
import AppearanceChoice from "./components/AppearanceChoice.jsx";
import { applyTheme, loadTheme, saveTheme } from "./utils/theme.js";
import { remapUntracked } from "./utils/tidy.js";
import useUpdateAvailable from "./hooks/useUpdateAvailable.js";
import { loadExpiry, saveExpiry } from "./utils/expiry.js";
import { backupStatus, storageProtection } from "./utils/backupStatus.js";
import {
  hiveStatuses,
  overdueCount,
  loadLimitDays,
  saveLimitDays,
  loadUntracked,
  saveUntracked,
  toggleUntracked,
  loadOnlyDue,
  saveOnlyDue,
} from "./utils/hiveStatus.js";
import { todayLocal } from "./utils/date.js";
import ActionButtons from "./components/ActionButtons.jsx";
import BackupReminder from "./components/BackupReminder.jsx";
import DraftNotice from "./components/DraftNotice.jsx";
import MissingFieldsWarning from "./components/MissingFieldsWarning.jsx";
import InputProblems from "./components/InputProblems.jsx";
import { ProblemsContext } from "./components/problemsContext.js";
import useHiveLog from "./hooks/useHiveLog.js";

export default function HiveLogbook() {
  const {
    form,
    log,
    loading,
    justSaved,
    importMessage,
    hiveIdError,
    missingFields,
    inputProblems,
    goToField,
    needsBackupReminder,
    entriesSinceBackup,
    correctionsSinceBackup,
    set,
    setCheck,
    addToLog,
    confirmAddAnyway,
    dismissMissingFields,
    draftRestored,
    discardDraft,
    deleteEntry,
    updateEntry,
    applyChanges,
    clearLog,
    exportAll,
    lastBackupDate,
    backedUpBefore,
    changesSinceBackup,
    groups,
    backupToFile,
    restoreFromFile,
  } = useHiveLog();

  // Expiry dates (EpiPen and other items), kept on the phone. Shared by the
  // warning at the top, the expiry list and the gear list.
  const [expiry, setExpiry] = useState(loadExpiry);
  const changeExpiry = (next) => {
    setExpiry(next);
    saveExpiry(next);
  };

  // How long before an unchecked hive counts as overdue. Kept here so the Hives
  // button can show how many are overdue while another view is open.
  const [limit, setLimit] = useState(loadLimitDays);
  const changeLimit = (days) => {
    setLimit(days);
    saveLimitDays(days);
  };

  // Hives set aside as call-outs: they stay in the list but are never overdue.
  const [untracked, setUntracked] = useState(loadUntracked);
  const changeUntracked = (keys) => {
    const next = toggleUntracked(untracked, keys);
    setUntracked(next);
    saveUntracked(next);
  };

  // Which person's hives and which group the Hives view shows. Empty means all.
  const [hiveFilters, setHiveFilters] = useState({ initials: "", group: "" });

  // Whether the Hives view lists only the hives that are due.
  // Light, dark, or following the phone. The page is marked as soon as it changes.
  const [theme, setTheme] = useState(loadTheme);
  const changeTheme = (next) => {
    setTheme(next);
    saveTheme(next);
    applyTheme(next);
  };

  const [onlyDue, setOnlyDue] = useState(loadOnlyDue);
  const changeOnlyDue = (on) => {
    setOnlyDue(on);
    saveOnlyDue(on);
  };

  // A newer version of the app is online.
  const updateAvailable = useUpdateAvailable();

  // Saves the changes from Tidy names, and moves any hive put on hold to its new
  // name so it stays on hold.
  const applyTidy = async (plan) => {
    const before = log;
    const changed = await applyChanges(plan);
    if (changed > 0) {
      const next = remapUntracked(untracked, plan, before);
      setUntracked(next);
      saveUntracked(next);
    }
    return changed;
  };

  const overdue = overdueCount(
    hiveStatuses(log, todayLocal(), limit, untracked),
  );

  // Whether the phone has agreed to keep this app's data, and how safe the
  // records are: the last backup and anything changed since.
  const [protection, setProtection] = useState("unknown");
  useEffect(() => {
    storageProtection().then(setProtection);
  }, []);
  const saveStatus = backupStatus({
    lastBackupDate,
    today: todayLocal(),
    changesSince: changesSinceBackup,
    hasEntries: log.length > 0,
    backedUpBefore,
  });

  // Which view the page shows. It opens on the form.
  const [view, setView] = useState("log");

  // field name -> message, so each field can show its own problem.
  const problemByField = Object.fromEntries(
    (inputProblems ?? []).map((p) => [p.field, p.message]),
  );

  return (
    <div className="hive-app">
      <Header justSaved={justSaved} />

      {updateAvailable && (
        <UpdateBanner onUpdate={() => window.location.reload()} />
      )}

      <ExpiryBanner expiry={expiry} />

      <ViewTabs
        view={view === "tidy" ? "hives" : view}
        onChange={setView}
        overdue={overdue}
      />

      {view === "hives" && (
        <HiveStatusList
          log={log}
          limit={limit}
          onLimitChange={changeLimit}
          untracked={untracked}
          onToggleUntracked={changeUntracked}
          onlyDue={onlyDue}
          onOnlyDueChange={changeOnlyDue}
          filters={hiveFilters}
          onFiltersChange={setHiveFilters}
          deleteEntry={deleteEntry}
          updateEntry={updateEntry}
          onTidy={() => setView("tidy")}
        />
      )}

      {view === "tidy" && (
        <TidyNames
          log={log}
          onApply={applyTidy}
          onBack={() => setView("hives")}
          saveStatus={saveStatus}
          onBackup={backupToFile}
        />
      )}

      {view === "season" && <SeasonView log={log} />}

      {view === "gear" && (
        <>
          <AppearanceChoice theme={theme} onChange={changeTheme} />
          <ExpiryDates expiry={expiry} onChange={changeExpiry} />
          <GearList epipen={expiry.epipen.has} />
        </>
      )}

      {view === "log" && (
        <>
          <BackupCard
            status={saveStatus}
            protection={protection}
            onBackup={backupToFile}
            onExport={exportAll}
          />

          <DraftNotice visible={draftRestored} onDiscard={discardDraft} />

          <ProblemsContext.Provider value={problemByField}>
            <HiveDetailsSection
              form={form}
              set={set}
              hiveIdError={hiveIdError}
              groups={groups}
              log={log}
            />
            <WeatherSection form={form} set={set} />
            <ConditionSection form={form} set={set} />
            <MiteCheckSection form={form} set={set} setCheck={setCheck} />
            <TreatmentsSection form={form} set={set} setCheck={setCheck} />
            <FeedingSection form={form} set={set} setCheck={setCheck} />
            <AdditionsSection form={form} set={set} setCheck={setCheck} />
            <FoodStoresSection form={form} set={set} />
            <ExtractionSection form={form} set={set} />
            <NotesSection form={form} set={set} />
          </ProblemsContext.Provider>

          <InputProblems problems={inputProblems} onGoTo={goToField} />

          <MissingFieldsWarning
            fields={missingFields}
            onAddAnyway={confirmAddAnyway}
            onGoBack={dismissMissingFields}
          />

          <BackupReminder
            visible={needsBackupReminder}
            count={entriesSinceBackup}
            corrections={correctionsSinceBackup}
            onBackup={backupToFile}
          />

          <ActionButtons
            onAdd={addToLog}
            onClear={clearLog}
            onRestoreFile={restoreFromFile}
            count={log.length}
            importMessage={importMessage}
          />

          <InspectionLog
            log={log}
            loading={loading}
            deleteEntry={deleteEntry}
            updateEntry={updateEntry}
          />
        </>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { ApplicationsView } from './components/ApplicationsView';
import { DiscoveryView } from './components/DiscoveryView';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { OpportunityDrawer } from './components/OpportunityDrawer';
import { PostOpportunityModal } from './components/PostOpportunityModal';
import { ProfileView } from './components/ProfileView';
import { SavedView } from './components/SavedView';
import { Toast, type ToastMessage } from './components/Toast';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { isMissingSchemaError, isSupabaseConfigured } from './lib/supabase';
import {
  deleteApplication,
  fetchApplications,
  fetchOpportunities,
  fetchSavedOpportunities,
  removeSavedOpportunity,
  saveOpportunity,
  updateApplication,
  updateSavedNotes,
} from './services/api';
import type {
  Application,
  ApplicationStatus,
  AppView,
  Opportunity,
  SavedOpportunity,
} from './types/database';

function VitGetJobShell() {
  const {
    user,
    profile,
    loading: authLoading,
    schemaMissing: authSchemaMissing,
    passwordRecovery,
    refreshProfile,
    saveProfile,
    signOut,
  } = useAuth();
  const [activeView, setActiveView] = useState<AppView>('discover');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [selectedOpportunity, setSelectedOpportunity] = useState<Opportunity | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [oppsLoading, setOppsLoading] = useState(true);
  const [oppsError, setOppsError] = useState<string | null>(null);
  const [oppsSchemaMissing, setOppsSchemaMissing] = useState(false);

  const [savedItems, setSavedItems] = useState<SavedOpportunity[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);

  const [applications, setApplications] = useState<Application[]>([]);
  const [appsLoading, setAppsLoading] = useState(false);

  const notify = useCallback(
    (text: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
      setToast({ id: Date.now(), text, tone });
    },
    []
  );

  const loadOpportunities = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setOppsSchemaMissing(true);
      setOppsLoading(false);
      return;
    }
    setOppsLoading(true);
    setOppsError(null);
    try {
      const data = await fetchOpportunities();
      setOpportunities(data);
      setOppsSchemaMissing(false);
    } catch (err) {
      if (isMissingSchemaError(err)) {
        setOppsSchemaMissing(true);
      } else {
        setOppsError(
          err instanceof Error ? err.message : 'Unable to fetch listings from Supabase.'
        );
      }
    } finally {
      setOppsLoading(false);
    }
  }, []);

  const loadUserRecords = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setSavedItems([]);
      setApplications([]);
      return;
    }
    setSavedLoading(true);
    setAppsLoading(true);
    try {
      const [savedData, appsData] = await Promise.all([
        fetchSavedOpportunities(user.id),
        fetchApplications(user.id),
      ]);
      setSavedItems(savedData);
      setApplications(appsData);
    } catch (err) {
      if (isMissingSchemaError(err)) {
        setOppsSchemaMissing(true);
      }
    } finally {
      setSavedLoading(false);
      setAppsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadOpportunities();
  }, [loadOpportunities]);

  useEffect(() => {
    void loadUserRecords();
  }, [loadUserRecords]);

  const savedIds = useMemo(
    () => new Set(savedItems.map((item) => item.opportunity_id)),
    [savedItems]
  );

  const appliedByOpportunityId = useMemo(() => {
    const map = new Map<string, Application>();
    for (const app of applications) {
      map.set(app.opportunity_id, app);
    }
    return map;
  }, [applications]);

  const appliedIds = useMemo(
    () => new Set(appliedByOpportunityId.keys()),
    [appliedByOpportunityId]
  );

  const schemaMissing = oppsSchemaMissing || authSchemaMissing;

  const handleRetryAll = useCallback(() => {
    void loadOpportunities();
    void loadUserRecords();
    void refreshProfile();
  }, [loadOpportunities, loadUserRecords, refreshProfile]);

  const handleToggleSave = useCallback(
    async (opportunity: Opportunity) => {
      if (!user) {
        setAuthModalOpen(true);
        return;
      }

      const alreadySaved = savedIds.has(opportunity.id);
      try {
        if (alreadySaved) {
          await removeSavedOpportunity(user.id, opportunity.id);
          setSavedItems((prev) => prev.filter((item) => item.opportunity_id !== opportunity.id));
          notify('Removed from saved opportunities.', 'neutral');
        } else {
          const created = await saveOpportunity(user.id, opportunity.id);
          setSavedItems((prev) => [created, ...prev]);
          notify(`Saved ${opportunity.title}.`, 'success');
        }
      } catch (err) {
        notify(
          err instanceof Error ? err.message : 'Unable to update saved opportunities.',
          'error'
        );
      }
    },
    [user, savedIds, notify]
  );

  const handleSaveNotes = useCallback(
    async (opportunityId: string, notes: string) => {
      if (!user) return;
      await updateSavedNotes(user.id, opportunityId, notes);
      setSavedItems((prev) =>
        prev.map((item) =>
          item.opportunity_id === opportunityId ? { ...item, notes: notes.trim() || null } : item
        )
      );
      notify('Note saved.', 'success');
    },
    [user, notify]
  );

  const handleApplicationSubmitted = useCallback((application: Application) => {
    setApplications((prev) => [application, ...prev]);
  }, []);

  const handleUpdateApplication = useCallback(
    async (
      applicationId: string,
      updates: { status?: ApplicationStatus; personal_notes?: string }
    ) => {
      if (!user) return;
      const updated = await updateApplication(user.id, applicationId, updates);
      setApplications((prev) => prev.map((app) => (app.id === applicationId ? updated : app)));
    },
    [user]
  );

  const handleDeleteApplication = useCallback(
    async (applicationId: string) => {
      if (!user) return;
      await deleteApplication(user.id, applicationId);
      setApplications((prev) => prev.filter((app) => app.id !== applicationId));
    },
    [user]
  );

  const handleOpenPostModal = () => {
    if (!user) {
      setAuthModalOpen(true);
      notify('Sign in to publish an opportunity.', 'neutral');
      return;
    }
    setPostModalOpen(true);
  };

  const handleOpportunityCreated = (created: Opportunity) => {
    setOpportunities((prev) => [created, ...prev]);
    notify(`Published "${created.title}".`, 'success');
    setActiveView('discover');
  };

  const handleSignOut = async () => {
    await signOut();
    setSavedItems([]);
    setApplications([]);
    notify('Signed out.', 'neutral');
  };

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-zinc-900">
      <Navbar
        activeView={activeView}
        onNavigate={handleNavigate}
        userEmail={user?.email ?? null}
        profile={profile}
        savedCount={savedItems.length}
        applicationCount={applications.length}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1">
        {activeView === 'discover' && (
          <DiscoveryView
            opportunities={opportunities}
            loading={oppsLoading}
            error={oppsError}
            schemaMissing={schemaMissing}
            savedIds={savedIds}
            appliedIds={appliedIds}
            userSkills={profile?.skills ?? []}
            onRetry={handleRetryAll}
            onSelectOpportunity={setSelectedOpportunity}
            onToggleSave={(opp) => void handleToggleSave(opp)}
            onOpenPostModal={handleOpenPostModal}
          />
        )}

        {activeView === 'saved' && (
          <SavedView
            userId={user?.id ?? null}
            savedItems={savedItems}
            loading={savedLoading}
            schemaMissing={schemaMissing}
            appliedIds={appliedIds}
            onRetry={handleRetryAll}
            onRequireAuth={() => setAuthModalOpen(true)}
            onBrowse={() => handleNavigate('discover')}
            onSelectOpportunity={setSelectedOpportunity}
            onRemoveSaved={(opp) => void handleToggleSave(opp)}
            onSaveNotes={handleSaveNotes}
          />
        )}

        {activeView === 'applications' && (
          <ApplicationsView
            userId={user?.id ?? null}
            applications={applications}
            loading={appsLoading}
            schemaMissing={schemaMissing}
            onRetry={handleRetryAll}
            onRequireAuth={() => setAuthModalOpen(true)}
            onBrowse={() => handleNavigate('discover')}
            onSelectOpportunity={setSelectedOpportunity}
            onUpdateApplication={handleUpdateApplication}
            onDeleteApplication={handleDeleteApplication}
            onNotify={notify}
          />
        )}

        {activeView === 'profile' && (
          <ProfileView
            userId={user?.id ?? null}
            userEmail={user?.email ?? null}
            profile={profile}
            loading={authLoading}
            schemaMissing={schemaMissing}
            onRetry={handleRetryAll}
            onRequireAuth={() => setAuthModalOpen(true)}
            onSaveProfile={saveProfile}
            onNotify={notify}
          />
        )}
      </main>

      <Footer onNavigate={handleNavigate} onOpenPostModal={handleOpenPostModal} />

      <OpportunityDrawer
        opportunity={selectedOpportunity}
        profile={profile}
        userId={user?.id ?? null}
        isSaved={selectedOpportunity ? savedIds.has(selectedOpportunity.id) : false}
        existingApplication={
          selectedOpportunity
            ? appliedByOpportunityId.get(selectedOpportunity.id) ?? null
            : null
        }
        onClose={() => setSelectedOpportunity(null)}
        onToggleSave={(opp) => void handleToggleSave(opp)}
        onRequireAuth={() => setAuthModalOpen(true)}
        onApplicationSubmitted={handleApplicationSubmitted}
        onProfileResumeUpdated={async (meta) => {
          await saveProfile(meta);
        }}
        onNotify={notify}
      />

      <AuthModal
        open={authModalOpen || passwordRecovery}
        recoveryMode={passwordRecovery}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(msg) => notify(msg, 'success')}
      />

      <PostOpportunityModal
        open={postModalOpen}
        userId={user?.id ?? null}
        onClose={() => setPostModalOpen(false)}
        onRequireAuth={() => setAuthModalOpen(true)}
        onCreated={handleOpportunityCreated}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <VitGetJobShell />
    </AuthProvider>
  );
}

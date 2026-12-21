import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, HardDrive, Database, Server, Layers, Cpu, Mail, RefreshCw } from 'lucide-react';
import { Container, Section, Grid, Stack } from '../components/layout/LayoutPrimitives';
import { fadeUp, staggerContainer } from '../constants/animations';
import { apiFetch } from '../lib/api';

interface HealthStatus {
  status: string;
  api: string;
  database: string;
  storage: string;
  version: string;
  uptime: string;
}

export const Dashboard: React.FC = () => {
  const [projectCount, setProjectCount] = useState<number | null>(null);
  const [rdCount, setRdCount] = useState<number | null>(null);
  const [skillCatCount, setSkillCatCount] = useState<number | null>(null);
  const [messageCount, setMessageCount] = useState<number | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStats = async () => {
    setLoading(true);
    try {
      const [projRes, rdRes, skillRes, msgRes, healthRes] = await Promise.allSettled([
        apiFetch<{ success: boolean; data: any[] }>('/api/v1/projects'),
        apiFetch<{ success: boolean; data: any[] }>('/api/v1/research'),
        apiFetch<{ success: boolean; data: any[] }>('/api/v1/skills'),
        apiFetch<{ success: boolean; data: { total?: number } }>('/api/v1/messages?size=1'),
        apiFetch<HealthStatus>('/api/v1/health')
      ]);

      if (projRes.status === 'fulfilled' && Array.isArray(projRes.value?.data)) {
        setProjectCount(projRes.value.data.length);
      }
      if (rdRes.status === 'fulfilled' && Array.isArray(rdRes.value?.data)) {
        setRdCount(rdRes.value.data.length);
      }
      if (skillRes.status === 'fulfilled' && Array.isArray(skillRes.value?.data)) {
        setSkillCatCount(skillRes.value.data.length);
      }
      if (msgRes.status === 'fulfilled') {
        setMessageCount(msgRes.value?.data?.total ?? 0);
      }
      if (healthRes.status === 'fulfilled' && healthRes.value) {
        setHealth(healthRes.value);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const isHealthy = health?.status === 'healthy';

  const systemHealth = [
    {
      name: 'API Services',
      status: health?.api || (loading ? 'checking' : 'offline'),
      details: health ? `Version ${health.version} • Uptime ${health.uptime}` : 'Connecting to backend...',
      icon: <Server size={14} className={health?.api === 'online' ? 'text-success' : 'text-secondary'} />
    },
    {
      name: 'Database Engine',
      status: health?.database || (loading ? 'checking' : 'offline'),
      details: health?.database === 'online' ? 'Persistent CMS store active' : 'Database unreachable',
      icon: <Database size={14} className={health?.database === 'online' ? 'text-success' : 'text-secondary'} />
    },
    {
      name: 'File Storage',
      status: health?.storage || (loading ? 'checking' : 'offline'),
      details: health?.storage === 'online' ? 'Upload directory writable' : 'Storage unavailable',
      icon: <HardDrive size={14} className={health?.storage === 'online' ? 'text-success' : 'text-secondary'} />
    }
  ];

  const statMetrics = [
    {
      label: 'Total Case Studies',
      value: projectCount !== null ? String(projectCount) : '—',
      change: 'Synced with CMS database',
      icon: <Layers size={18} />
    },
    {
      label: 'Active R&D Nodes',
      value: rdCount !== null ? String(rdCount) : '—',
      change: `${skillCatCount ?? '—'} skill categories`,
      icon: <Cpu size={18} />
    },
    {
      label: 'Inbox Messages',
      value: messageCount !== null ? String(messageCount) : '—',
      change: 'Recorded in database',
      icon: <Mail size={18} />
    }
  ];

  return (
    <Section className="!py-12">
      <Container>
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="space-y-12"
        >
          {/* Header section */}
          <motion.div variants={fadeUp} className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-border/30 pb-6">
            <div>
              <span className="text-[10px] uppercase tracking-[0.25em] text-accent font-semibold block mb-2">
                Operational Overview
              </span>
              <h1 className="text-3xl font-semibold tracking-tight text-primary uppercase">
                Console Dashboard
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={loadStats}
                disabled={loading}
                className="flex items-center gap-2 bg-surface/50 border border-neutral-border hover:border-accent px-4 py-2 rounded-[20px] text-[10px] uppercase tracking-wider text-secondary hover:text-primary transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
                Refresh
              </button>
              <div className="flex items-center gap-2 bg-surface/50 border border-neutral-border px-4 py-2 rounded-[20px]">
                <span className={`w-2 h-2 rounded-full ${isHealthy ? 'bg-success animate-pulse' : 'bg-red-400'}`} />
                <span className="text-[10px] uppercase tracking-wider text-secondary">
                  {loading ? 'checking status' : isHealthy ? 'system operating nominal' : 'degraded status'}
                </span>
              </div>
            </div>
          </motion.div>

          {/* Core metrics strip */}
          <Grid cols={3} gap="lg">
            {statMetrics.map((stat, idx) => (
              <motion.div
                key={idx}
                variants={fadeUp}
                className="bg-surface border border-neutral-border p-6 rounded-[20px] shadow-premium flex items-center justify-between"
              >
                <Stack spacing="xs">
                  <span className="text-[10px] uppercase tracking-wider text-secondary opacity-60">
                    {stat.label}
                  </span>
                  <span className="text-4xl font-semibold tracking-tight text-primary">
                    {stat.value}
                  </span>
                  <span className="text-[10px] text-accent tracking-wider font-medium">
                    {stat.change}
                  </span>
                </Stack>
                <div className="w-10 h-10 rounded-[12px] bg-bg border border-neutral-border flex items-center justify-center text-secondary">
                  {stat.icon}
                </div>
              </motion.div>
            ))}
          </Grid>

          {/* System Health Status Checklist */}
          <motion.div
            variants={fadeUp}
            className="bg-surface border border-neutral-border p-8 rounded-[20px] shadow-premium space-y-6"
          >
            <h3 className="text-lg font-medium text-primary tracking-tight flex items-center gap-3">
              <ShieldCheck size={18} className="text-accent" /> System Health Status
            </h3>
            
            <Stack spacing="sm" className="divide-y divide-neutral-border/30">
              {systemHealth.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-[8px] bg-bg border border-neutral-border flex items-center justify-center">
                      {item.icon}
                    </div>
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-medium text-primary">{item.name}</h4>
                      <p className="text-[10px] text-secondary font-light">{item.details}</p>
                    </div>
                  </div>
                  <span className={`text-[9px] uppercase tracking-widest px-2 py-0.5 rounded-[8px] border font-semibold ${
                    item.status === 'online'
                      ? 'text-success bg-success/5 border-success/20'
                      : 'text-secondary bg-bg border-neutral-border'
                  }`}>
                    {item.status}
                  </span>
                </div>
              ))}
            </Stack>
          </motion.div>
        </motion.div>
      </Container>
    </Section>
  );
};
export default Dashboard;

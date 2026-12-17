import React, { useCallback, useEffect, useState } from 'react';
import { Text, TextInput, View, Pressable, StyleSheet } from 'react-native';
import { Route, useNav } from '../../App';
import { api, Child } from '../api';
import { useSession } from '../session';
import { Screen, Card, Button, H1, H2, Muted, TopBar, Pill, Loading } from '../ui';
import { colors } from '../theme';
import { useFeedbackSettings } from '../useFeedbackSettings';
import { hapticsSupported } from '../feedback';

const REGIONS = ['India-North', 'India-South', 'India-West', 'US-West', 'US-East', 'UK', 'Singapore', 'UAE', 'Global'];
const AVATARS = ['🦊', '🦁', '🦄', '🐼', '🐯', '🐸', '🐙', '🐲', '🦉', '🐧'];

export function ParentLogin({ go }: { go: (r: Route) => void }) {
  const s = useSession();
  const nav = useNav();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('demo@brightquest.app');
  const [password, setPassword] = useState('demo1234');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api(`/auth/${mode}`, { body: { email, password, name } });
      s.setParent(r.token, r.user.name);
      nav.reset({ name: 'parentHome' });
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Screen bg={colors.parentBg}>
      <TopBar title="" onBack={() => (nav.canGoBack ? nav.back() : nav.reset({ name: 'welcome' }))} />
      <View style={{ maxWidth: 420, width: '100%', alignSelf: 'center' }}>
        <H1 style={{ marginBottom: 6 }}>{mode === 'login' ? 'Welcome back' : 'Create your family account'}</H1>
        <Muted style={{ marginBottom: 18 }}>Parents sign in here. Kids play from a profile you hand them.</Muted>
        <Card>
          {mode === 'signup' && <Field label="Your name" value={name} onChangeText={setName} />}
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />
          {err ? <Text style={{ color: colors.coral, marginBottom: 10 }}>{err}</Text> : null}
          <Button title={busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} onPress={submit} disabled={busy} />
          <Pressable onPress={() => { setMode(mode === 'login' ? 'signup' : 'login'); setErr(''); if (mode === 'login') { setEmail(''); setPassword(''); } }} style={{ marginTop: 14 }}>
            <Text style={{ color: colors.primary, textAlign: 'center', fontWeight: '700' }}>
              {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
            </Text>
          </Pressable>
        </Card>
        {mode === 'login' && <Muted style={{ textAlign: 'center', marginTop: 12, fontSize: 13 }}>Demo account is pre-filled.</Muted>}
      </View>
    </Screen>
  );
}

function Field(props: React.ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontWeight: '700', color: colors.ink, marginBottom: 6 }}>{props.label}</Text>
      <TextInput {...props} style={styles.input} placeholderTextColor={colors.muted} />
    </View>
  );
}

export function ParentHome({ go }: { go: (r: Route) => void }) {
  const s = useSession();
  const nav = useNav();
  const [kids, setKids] = useState<Child[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api('/me', { token: s.parentToken }).then((r) => setKids(r.children)).catch((e) => {
      if (/sign in/i.test(e.message)) s.setParent(null); else setErr(e.message);
    });
  }, [s.parentToken]);
  useEffect(load, [load]);

  const handTo = async (c: Child) => {
    const r = await api(`/children/${c.id}/session-token`, { token: s.parentToken, body: {} });
    s.setChild(r.token, r.child);
    nav.reset({ name: 'kid' });
  };

  return (
    <Screen bg={colors.parentBg}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <View>
          <Muted>Parent space</Muted>
          <H1>Hi{s.parentName ? `, ${s.parentName.split(' ')[0]}` : ''} 👋</H1>
        </View>
        <Button small title="Sign out" color={colors.muted} onPress={() => { s.setParent(null); nav.reset({ name: 'welcome' }); }} />
      </View>

      {err ? <Text style={{ color: colors.coral }}>{err}</Text> : null}
      {!kids ? <Loading /> : (
        <View style={{ gap: 14 }}>
          {kids.map((c) => (
            <Card key={c.id} style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <Text style={{ fontSize: 44 }}>{c.avatar}</Text>
              <View style={{ flex: 1, minWidth: 160 }}>
                <Text style={{ fontSize: 20, fontWeight: '800', color: colors.ink }}>{c.nickname}</Text>
                <Muted>Age {c.age} · {c.region} · Level {c.level} · {c.dailyLimitMin} min/day</Muted>
              </View>
              <Button small title="📊 View progress" color={colors.primary} onPress={() => go({ name: 'dashboard', childId: c.id })} />
              <Button small title="🎮 Hand to child" color={colors.sun} onPress={() => handTo(c)} />
            </Card>
          ))}
          {kids.length === 0 && <Muted>Add your first child to get started.</Muted>}
          <DeviceSettings />
          {adding ? <AddChild onDone={() => { setAdding(false); load(); }} /> : <Button title="+ Add a child" color={colors.mint} onPress={() => setAdding(true)} />}
        </View>
      )}
    </Screen>
  );
}

function DeviceSettings() {
  const [fb, setFb] = useFeedbackSettings();
  return (
    <Card>
      <Text style={{ fontWeight: '800', color: colors.ink, marginBottom: 4 }}>Sound and vibration on this device</Text>
      <Muted style={{ fontSize: 13, marginBottom: 10 }}>Short game sounds for right and wrong answers{hapticsSupported ? ', plus gentle vibration' : ''}. A phone on silent stays silent.</Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Pill label={fb.sound ? '🔊 Sound on' : '🔇 Sound off'} color={colors.primary} active={fb.sound} onPress={() => setFb({ sound: !fb.sound })} />
        {hapticsSupported
          ? <Pill label={fb.haptics ? '📳 Vibration on' : '📴 Vibration off'} color={colors.grape} active={fb.haptics} onPress={() => setFb({ haptics: !fb.haptics })} />
          : <Muted style={{ fontSize: 13, alignSelf: 'center' }}>Vibration works on phones and tablets.</Muted>}
      </View>
    </Card>
  );
}

function AddChild({ onDone }: { onDone: () => void }) {
  const s = useSession();
  const [nickname, setNickname] = useState('');
  const [age, setAge] = useState('7');
  const [region, setRegion] = useState('India-North');
  const [avatar, setAvatar] = useState('🦊');
  const [limit, setLimit] = useState(30);
  const [err, setErr] = useState('');
  const save = async () => {
    try { await api('/children', { token: s.parentToken, body: { nickname, age: Number(age), region, avatar, dailyLimitMin: limit } }); onDone(); }
    catch (e: any) { setErr(e.message); }
  };
  return (
    <Card>
      <H2>New child profile</H2>
      <Field label="Nickname (shown on leaderboards, no real names)" value={nickname} onChangeText={setNickname} maxLength={20} />
      <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={2} />
      <Text style={styles.label}>Avatar</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 }}>
        {AVATARS.map((a) => (
          <Pressable key={a} onPress={() => setAvatar(a)} style={[styles.avatar, avatar === a && { borderColor: colors.primary }]}><Text style={{ fontSize: 28 }}>{a}</Text></Pressable>
        ))}
      </View>
      <Text style={styles.label}>Region (for regional competitions)</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {REGIONS.map((r) => <Pill key={r} label={r} active={region === r} onPress={() => setRegion(r)} />)}
      </View>
      <Text style={styles.label}>Daily limit</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 }}>
        {[15, 30, 45, 60].map((m) => <Pill key={m} label={`${m} min`} color={colors.mint} active={limit === m} onPress={() => setLimit(m)} />)}
      </View>
      {err ? <Text style={{ color: colors.coral, marginBottom: 10 }}>{err}</Text> : null}
      <Button title="Save profile" onPress={save} />
    </Card>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1.5, borderColor: colors.line, borderRadius: 12, padding: 12, fontSize: 16, color: colors.ink, backgroundColor: '#fff' },
  label: { fontWeight: '700', color: colors.ink, marginBottom: 8, marginTop: 4 },
  avatar: { padding: 6, borderRadius: 12, borderWidth: 2, borderColor: 'transparent', marginRight: 6 },
});

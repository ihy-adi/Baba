import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, shadow } from '../theme';
import { fx } from '../feedback';

/**
 * Shown after a wrong answer. The child must type the correct answer to continue,
 * which turns a mistake into a retrieval moment instead of a flash that disappears.
 *
 * - Matching ignores case, spaces and punctuation.
 * - Long answers (more than 14 letters) only need the first word, so kids aren't stuck typing a sentence.
 * - Numbers get a number keypad on phones.
 */
export function TypeTheAnswer({ answer, question, onDone, explanation }: {
  answer: string; question?: string; explanation?: string; onDone: () => void;
}) {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9.\/]/g, '');
  const target = answer.replace(/\s+/g, ' ').trim();
  const needed = target.replace(/\s/g, '').length > 14 ? target.split(' ')[0] : target;
  const numeric = /^-?[\d.\/]+$/.test(needed);
  const [value, setValue] = useState('');
  const [shake] = useState(() => new Animated.Value(0));
  const inputRef = useRef<any>(null);
  const done = useRef(false);

  useEffect(() => { const t = setTimeout(() => inputRef.current?.focus(), 150); return () => clearTimeout(t); }, []);

  const check = (v: string) => {
    setValue(v);
    if (!done.current && norm(v) === norm(needed)) {
      done.current = true;
      fx.tap();
      setTimeout(onDone, 250);
    }
  };
  const submit = () => {
    if (norm(value) === norm(needed)) return;
    fx.wrong();
    setTimeout(() => setValue(''), 300); // clear so the child can simply try again
    Animated.sequence([10, -10, 6, -6, 0].map((x) => Animated.timing(shake, { toValue: x, duration: 50, useNativeDriver: Platform.OS !== 'web' }))).start();
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Let's lock it in 🔐</Text>
      {question ? <Text style={styles.q}>{question}</Text> : null}
      <Text style={styles.label}>The answer is</Text>
      <Text style={styles.answer}>{target}</Text>
      {explanation ? <Text style={styles.explain}>{explanation}</Text> : null}
      <Text style={styles.label}>{needed === target ? 'Type it to keep going:' : `Type "${needed}" to keep going:`}</Text>
      <Animated.View style={{ transform: [{ translateX: shake }] }}>
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={check}
          onSubmitEditing={submit}
          keyboardType={numeric ? 'numbers-and-punctuation' : 'default'}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={needed}
          placeholderTextColor="#C9CBE0"
          style={styles.input}
          accessibilityLabel={`Type ${needed}`}
        />
      </Animated.View>
      <Pressable onPress={submit} style={styles.check}><Text style={styles.checkText}>Check</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 20, borderWidth: 3, borderColor: colors.sun, ...shadow, alignItems: 'stretch' },
  title: { fontSize: 22, fontWeight: '900', color: colors.ink, textAlign: 'center', marginBottom: 6 },
  q: { fontSize: 18, color: colors.muted, textAlign: 'center', marginBottom: 8 },
  label: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 6 },
  answer: { fontSize: 38, fontWeight: '900', color: colors.mint, textAlign: 'center', marginVertical: 4 },
  explain: { fontSize: 15, color: colors.ink, textAlign: 'center', marginVertical: 6, lineHeight: 21 },
  input: { borderWidth: 3, borderColor: colors.primary, borderRadius: 16, padding: 14, fontSize: 28, fontWeight: '800', textAlign: 'center', color: colors.ink, marginTop: 8, backgroundColor: colors.primarySoft },
  check: { marginTop: 12, backgroundColor: colors.primary, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  checkText: { color: '#fff', fontWeight: '900', fontSize: 18 },
});

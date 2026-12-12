// A friends circle: name it, then invite people. Centre circles are made by approved organisers only.
import { useState } from 'react';
import { router } from 'expo-router';
import { BigButton, Body, Field, Notice, Screen } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';

export default function Create() {
  const [name, setName] = useState('');
  const { busy, message, run } = useAction();
  const create = () => run(async () => {
    const { id } = await api('/api/circles', { method: 'POST', body: JSON.stringify({ name, kind: 'friends' }) });
    router.replace({ pathname: '/circle/invite', params: { circleId: id, name: name.trim() } });
  });
  return (
    <Screen back title="Start a friends circle" footer={<BigButton label="Continue" busy={busy} disabled={!name.trim()} onPress={create} />}>
      <Field label="Name of the circle" value={name} onChangeText={setName} maxLength={60} />
      <Notice>{message}</Notice>
      <Body muted>Friends can share messages and voice notes here. There is never any money in a circle.</Body>
    </Screen>
  );
}

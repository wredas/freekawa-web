// Only loaded by the test server. Keep the published profile mapper in use.
export { mapProfileToDeviceProfile, mapDeviceProfileToAppProfile,
    normalizeTelemetrySample } from 'real-protocol';

export class IkawaBleTransport {
    static isSupported() { return true; }
}

const device = window.fakeRoaster = { calls: [], writes: [], mode: 'ok' };
export class IkawaClient {
    onDisconnect(handler) {
        device.disconnect = handler;
        return () => { delete device.disconnect; };
    }
    destroy() {}
    async requestDevice() { return {}; }
    async connect() { return { deviceName: 'Offline fixture', mtu: 128 }; }
    async getProfile() {
        device.calls.push('read');
        return {};
    }
    async getSupportInfo() {
        device.calls.push('schema');
        if (device.mode === 'offline') throw Error('Fixture disconnected');
        return { respMachPropGetSupportInfo: { profileSchema: 2 } };
    }
    async setProfile(profile) {
        device.calls.push('write');
        device.writes.push(structuredClone(profile));
        if (device.mode === 'negative') return { resp: 'ERROR' };
        if (device.mode === 'timeout') throw Error('Fixture write timeout');
        if (device.mode === 'pending') {
            await new Promise(resolve => { device.finish = resolve; });
        }
        return { resp: 'OK' };
    }
}

import { describe, expect, it } from 'vitest';
import { forwardedClientHeaders } from './audit-headers';

function event(ip: string | Error, userAgent: string | null) {
	return {
		getClientAddress: () => {
			if (ip instanceof Error) throw ip;
			return ip;
		},
		request: new Request('https://app.cropwatch.io/', {
			headers: userAgent ? { 'user-agent': userAgent } : {}
		})
	};
}

describe('forwardedClientHeaders', () => {
	it('names the client only when no key is configured', () => {
		expect(forwardedClientHeaders(event('198.51.100.9', 'Mozilla/5.0'), '')).toEqual({
			'x-cw-client': 'web'
		});
	});

	it('forwards the browser address and user agent with the key', () => {
		expect(forwardedClientHeaders(event('198.51.100.9', 'Mozilla/5.0'), 'k')).toEqual({
			'x-cw-client': 'web',
			'x-cw-forward-key': 'k',
			'x-cw-client-ip': '198.51.100.9',
			'x-cw-client-ua': 'Mozilla/5.0'
		});
	});

	it('copes with an unknown address and a non-ASCII user agent', () => {
		expect(forwardedClientHeaders(event(new Error('prerender'), 'Bröwser'), 'k')).toEqual({
			'x-cw-client': 'web',
			'x-cw-forward-key': 'k',
			'x-cw-client-ua': 'Br?wser'
		});
	});
});

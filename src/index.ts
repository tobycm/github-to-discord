/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Bind resources to your worker in `wrangler.jsonc`. After adding bindings, a type definition for the
 * `Env` object can be regenerated with `npm run cf-typegen`.
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

interface GitHubUser {
	login: string;
	avatar_url: string;
}

interface GitHubIssue {
	title: string;
	html_url: string;
	number: number;
	assignees: GitHubUser[];
}

interface GitHubRepo {
	name: string;
}

interface GitHubPayload {
	action: 'assigned' | 'unassigned' | string;
	issue?: GitHubIssue;
	assignee?: GitHubUser;
	repository?: GitHubRepo;
}

const GITHUB_TO_DISCORD_MAP: { [githubUsername: string]: string } = {
	tobycm: '487597510559531009',
	drewashton: '1020099001615396874',
	jwalkersd67: '644678566566690827',
	reeggerjohnson: '1415111108489904219',
	'shauryab0600-collab': '1298839089415720981',
	trufflesyt: '1415100251219689612',
	Blobby2077: '1037524319259074690',
};

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		if (request.method !== 'POST') {
			return new Response('Method Not Allowed. Please send a POST request.', { status: 405 });
		}

		try {
			const payload = (await request.json()) as GitHubPayload;
			const { action, issue, assignee, repository } = payload;

			// 4. --- FILTER ---
			if ((action === 'assigned' || action === 'unassigned') && issue && assignee && repository) {
				// --- 5. GET USER & ACTION DETAILS ---
				const id = GITHUB_TO_DISCORD_MAP[assignee.login];
				const mention = id ? `<@${id}>` : `**${assignee.login}**`;

				const content = `Hey ${mention}, you are **${action}** to **${issue.title}** (#${issue.number})`;

				// --- 7. Send to Discord ---
				await fetch(env.DISCORD_WEBHOOK_URL, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						content,
						allowed_mentions: {
							users: id ? [id] : [], // Only allow pinging this user
						},
					}),
				});

				return new Response('OK', { status: 200 });
			}

			return new Response("Ignored (not 'assigned' or 'unassigned').", { status: 200 });
		} catch (e: unknown) {
			const error = e as Error;
			console.error('Error processing webhook:', error.message);
			return new Response(`Error processing webhook: ${error.message}`, { status: 500 });
		}
	},
} satisfies ExportedHandler<Env>;

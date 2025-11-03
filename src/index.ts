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
}

interface GitHubRepo {
	name: string;
}

interface GitHubPayload {
	action: string;
	issue?: GitHubIssue;
	assignee?: GitHubUser;
	repository?: GitHubRepo;
	sender?: GitHubUser;
}

const GITHUB_TO_DISCORD_MAP: { [githubUsername: string]: string } = {
	tobycm: '487597510559531009',
	drewashton: '1020099001615396874',
	jwalkersd67: '644678566566690827',
	reeggerjohnson: '1415111108489904219',
	'shauryab0600-collab': '1298839089415720981',
	trufflesyt: '1415100251219689612',
};

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		if (request.method !== 'POST') {
			return new Response('Method Not Allowed. Please send a POST request.', { status: 405 });
		}

		try {
			const payload = (await request.json()) as GitHubPayload;

			if (payload.action === 'assigned' && payload.issue && payload.assignee && payload.repository && payload.sender) {
				const { issue, assignee, repository, sender } = payload;

				// 4. LOOKUP: Find the Discord ID using the GitHub login
				const discordUserId = GITHUB_TO_DISCORD_MAP[assignee.login];

				// 5. CREATE MENTION: Create the <@USER_ID> string for the ping.
				// If not found, we'll just use their GitHub name in the embed.
				const mentionString = discordUserId ? `<@${discordUserId}>` : `**${assignee.login}** (ID not mapped)`;
				const pingContent = discordUserId ? `Hey ${mentionString}, you've been assigned an issue!` : null;

				// 6. Build the rich Discord embed message
				const discordMessage = {
					// This `content` field is what sends the actual ping/notification
					content: pingContent,
					embeds: [
						{
							title: `[${repository.name}] Issue Assigned: ${issue.title}`,
							url: issue.html_url,
							color: 15258703, // Purple
							// We can use the mention string right in the description
							description: `**Assigned to:** ${mentionString}`,
							footer: {
								text: `Issue #${issue.number}`,
								icon_url: assignee.avatar_url,
							},
							timestamp: new Date().toISOString(),
						},
					],
					// This tells Discord "it's OK to ping this user"
					allowed_mentions: {
						users: discordUserId ? [discordUserId] : [], // Only allow pinging the assignee
					},
				};

				// 7. Send the new, custom message to Discord
				await fetch(env.DISCORD_WEBHOOK_URL, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify(discordMessage),
				});

				return new Response('OK', { status: 200 });
			}

			return new Response("Ignored (not an 'assigned' event).", { status: 200 });
		} catch (e: unknown) {
			const error = e as Error;
			console.error('Error processing webhook:', error.message);
			return new Response(`Error processing webhook: ${error.message}`, { status: 500 });
		}
	},
} satisfies ExportedHandler<Env>;

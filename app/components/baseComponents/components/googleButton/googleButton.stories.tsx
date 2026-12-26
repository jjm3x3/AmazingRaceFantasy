import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SessionContext } from "@/app/contexts/session";
import GoogleButton from "./googleButton";

const googleSdkUrl = "https://accounts.google.com/gsi/client";

// Loads the Google Identity Services SDK once, the same script SessionProvider adds in the app.
function loadGoogleSdk(): Promise<void> {
    if (window.google) {
        return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
        const scriptTag = document.createElement("script");
        scriptTag.src = googleSdkUrl;
        scriptTag.async = true;
        scriptTag.addEventListener("load", () => resolve());
        scriptTag.addEventListener("error", () => reject(new Error(`Could not load ${googleSdkUrl}`)));
        document.body.appendChild(scriptTag);
    });
}

const meta: Meta<typeof GoogleButton> = {
    title: "GoogleButton",
    component: GoogleButton,
    loaders: [loadGoogleSdk],
    decorators: [
        (Story) => (
            <SessionContext.Provider value={{
                sessionInfo: { userName: null, googleUserId: null, userId: null, sessionExpiresAt: null },
                setSessionInfo: () => {},
                googleSdkLoaded: true,
                setGoogleSdkLoaded: () => {}
            }}>
                <Story />
            </SessionContext.Provider>
        ),
    ],
    // The button is drawn once by the Google SDK, so remount it when the text changes.
    render: (args) => <GoogleButton key={args.googleButtonText} {...args} />,
    argTypes: {
        googleButtonText: {
            control: "select",
            options: ["signin", "signup_with"],
            description: "Which Google label the button shows: `signin` shows \"Sign in\" and `signup_with` shows \"Sign up with Google\"",
            table: {
                type: {
                    summary: "\"signin\" | \"signup_with\""
                }
            }
        },
        endpoint: {
            control: "select",
            options: ["/api/login", "/api/account"],
            description: "The API route that receives the Google credential in a POST body of `{ token }`. Use `/api/login` to sign in and `/api/account` to create an account",
            table: {
                type: {
                    summary: "\"/api/login\" | \"/api/account\""
                }
            }
        },
        accountServiceResponseHandler: {
            action: "accountServiceResponse",
            description: "Called with the `Response` from `endpoint` after the user picks a Google account",
            table: {
                type: {
                    summary: "(response: Response) => void"
                }
            }
        },
        classes: {
            control: "text",
            description: "Class names added to the element that wraps the Google button",
            table: {
                type: {
                    summary: "string"
                }
            }
        },
    },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
    args: {
        googleButtonText: "signin",
        endpoint: "/api/login",
    },
};

export const SignUp: Story = {
    args: {
        googleButtonText: "signup_with",
        endpoint: "/api/account",
    },
};

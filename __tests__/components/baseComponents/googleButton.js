import { render, fireEvent, waitFor } from "@testing-library/react";
import GoogleButton from "@/app/components/baseComponents/components/googleButton/googleButton";
import { SessionContext } from "@/app/contexts/session";
import { originalGoogle, getMockGoogleAccount, initializeGoogleMock, requestAccessTokenMock } from "../../setupGoogleAccountsSdk";

const mockRouter = { push: jest.fn() };

jest.mock("next/navigation", () => ({ useRouter: () => { return mockRouter} }));

beforeEach(() => {
    window.google = { accounts: getMockGoogleAccount("google_btn") };
    initializeGoogleMock.mockClear();
});

afterEach(() => {
    window.google = originalGoogle; // Restore original object
});

const mockgoogleSdkLoaded = true;
const mockSetGoogleSdkLoaded = jest.fn();
let mockSessionInfo = {
    sessionExpiresAt: null,
    userName: "Default User Name From Context",
    googleUserId: "xxx-xxx-xxx"
};
const mockSetSessionInfo = jest.fn();
const mockAccountServiceResponseHandler = jest.fn();

describe("GoogleButton Component", () => {
    it("should render a google button", async () => {
        // setup
        const { getByTestId } = render(
            <SessionContext.Provider value={{ sessionInfo: mockSessionInfo, setSessionInfo: mockSetSessionInfo, googleSdkLoaded: mockgoogleSdkLoaded, setGoogleSdkLoaded: mockSetGoogleSdkLoaded }}>
                <GoogleButton
                    googleButtonText="signup_with" 
                    endpoint="/api/account"
                    accountServiceResponseHandler={mockAccountServiceResponseHandler}
                />
            </SessionContext.Provider>);

        // assert
        await waitFor(()=> {
            expect(initializeGoogleMock).toHaveBeenCalled();
            expect(requestAccessTokenMock).toHaveBeenCalled();
            const googleBtnElm = getByTestId("google-test-btn");
            expect(googleBtnElm).toBeTruthy();
            expect(googleBtnElm.textContent).toEqual("This is my google button");
        });
    });

    it("should call the response handler", async () => {
        // setup
        const fakeResponse = {
            json: () => new Promise((res,_rej) => {
                res({ name: { firstName: "AFirstName" } })
            })
        };
        const fetchPromise = { then: jest.fn((resolve) => {
            resolve(fakeResponse);
        })};
        window.fetch = jest.fn()
            .mockImplementation(() => fetchPromise);

        const { getByTestId } = render(
            <SessionContext.Provider value={{ sessionInfo: mockSessionInfo, setSessionInfo: mockSetSessionInfo, googleSdkLoaded: mockgoogleSdkLoaded, setGoogleSdkLoaded: mockSetGoogleSdkLoaded }}>
                <GoogleButton
                    googleButtonText="signup_with" 
                    endpoint="/api/account" 
                    accountServiceResponseHandler={mockAccountServiceResponseHandler}
                />
            </SessionContext.Provider>);

        // Act
        const googleBtnElm = getByTestId("google-test-btn");
        fireEvent.click(googleBtnElm);

        // Assert
        await waitFor(() => {
            expect(mockAccountServiceResponseHandler).toHaveBeenCalled();
        });
    });
});

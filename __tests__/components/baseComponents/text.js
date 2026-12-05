import { fireEvent, render } from "@testing-library/react";
import TextInput from "../../../app/components/baseComponents/components/inputs/text/text";

describe("Text", ()=> {
    it("should render the text", ()=> {
        const { getByTestId } = render(<TextInput label="Test Label"
            placeholder="ex. test placeholder"
            isRequired={true}
            id="text-input"/>);
        expect(getByTestId("test-label-text-input")).toBeTruthy()
        expect(getByTestId("test-label-text-input").innerHTML).toBe("Test Label")
        expect(getByTestId("test-input-text-input")).toBeTruthy()
        expect(getByTestId("test-input-text-input").placeholder).toBe("ex. test placeholder")
        expect(document.querySelector("[data-testid='test-label-text-input-icon']")).toBeFalsy()
    });

    it("should validate the input", ()=> {
        const { getByTestId, queryByTestId } = render(<TextInput label="Test Label"
            placeholder="ex. test placeholder"
            isRequired={true}
            id="text-input"/>);
        expect(getByTestId("test-input-text-input").value).toBe("")
        expect(queryByTestId("test-label-text-input-icon")).toBeNull()
        fireEvent.change(getByTestId("test-input-text-input"), {target: {value: "abc123!@#"}})
        expect(getByTestId("test-input-text-input").value).toBe("abc123!@#")
        expect(getByTestId("test-label-text-input-icon")).toBeTruthy()
        expect(getByTestId("test-label-text-input-errorMsg")).toBeTruthy()
        fireEvent.change(getByTestId("test-input-text-input"), {target: {value: "abc123"}})
        expect(getByTestId("test-input-text-input").value).toBe("abc123")
        expect(queryByTestId("test-label-text-input-icon")).toBeNull()
        expect(queryByTestId("test-label-text-input-errorMsg")).toBeNull()
    });

    it("should not show an error for an empty value", ()=> {
        const { getByTestId, queryByTestId } = render(<TextInput label="Test Label"
            placeholder="ex. test placeholder"
            id="text-input"
            defaultValue="abc!"/>);
        expect(getByTestId("test-label-text-input-errorMsg")).toBeTruthy()
        fireEvent.change(getByTestId("test-input-text-input"), {target: {value: ""}})
        expect(queryByTestId("test-label-text-input-errorMsg")).toBeNull()
    });

    it("should report form validity when both callbacks are given", ()=> {
        const updateFormValidation = jest.fn();
        const getFormValidity = jest.fn(()=> false);
        const { getByTestId } = render(<TextInput label="Test Label"
            placeholder="ex. test placeholder"
            id="text-input"
            updateFormValidation={updateFormValidation}
            getFormValidity={getFormValidity}/>);
        fireEvent.change(getByTestId("test-input-text-input"), {target: {value: "abc"}})
        expect(getFormValidity).toHaveBeenCalledTimes(1)
        expect(updateFormValidation).toHaveBeenCalledWith(false)
    });
})

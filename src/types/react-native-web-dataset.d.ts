import "react-native";

declare module "react-native" {
  interface ViewProps {
    dataSet?: Record<string, string | undefined>;
  }

  interface TouchableWithoutFeedbackProps {
    dataSet?: Record<string, string | undefined>;
  }
}

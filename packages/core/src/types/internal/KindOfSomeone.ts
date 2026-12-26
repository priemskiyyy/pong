export type KindOfSomeone<Who> = {
  [Name in keyof Who]: Who[Name] extends undefined ? never : Name;
}[keyof Who];
